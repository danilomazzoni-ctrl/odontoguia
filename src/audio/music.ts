import {readJSON, writeJSON} from '../lib/storage.ts'
import {audioContext, masterNode, primeAudioElement} from './engine.ts'

/**
 * Música de fundo calma para as práticas do Alívio Somático.
 *
 * As 5 faixas vêm do Fractal (transcodificadas para MP3 estéreo para tocar também no Safari iOS).
 * Um único <audio> compartilhado é mantido com `loop = true` e roteado pelo Web Audio
 * (porque `HTMLAudioElement.volume` é somente leitura no iOS), com queda suave perto da volta
 * e histórico local para evitar repetir a mesma faixa em sessões seguidas.
 */

export type MusicTrack = {
  id: string
  title: string
  src: string
}

export const MUSIC_TRACKS: readonly MusicTrack[] = [
  {id: 'amanhecer', title: 'Meditação do Amanhecer', src: '/audio/musicas/amanhecer.mp3'},
  {id: 'amanhecer-2', title: 'Meditação do Amanhecer II', src: '/audio/musicas/amanhecer-2.mp3'},
  {id: 'subgrave-profundo', title: 'Meditação Subgrave', src: '/audio/musicas/subgrave-profundo.mp3'},
  {id: 'dissolver-se', title: 'Dissolver-se', src: '/audio/musicas/dissolver-se.mp3'},
  {id: 'samurai-zen', title: 'Samurai Zen', src: '/audio/musicas/samurai-zen.mp3'},
]

const HISTORY_KEY = 'player.trilhas'
/** Volume base (~12–13 dB abaixo da narração em -19 dBFS). */
const MUSIC_BASE_LEVEL = 0.24
/** Ajuste por prática para deixar espaço à voz e ao próprio som (zumbido/silêncio/sono). */
const PRACTICE_MUSIC_TRIM: Record<string, number> = {
  'zumbido-suave': 0.55,
  // Só toca se a pessoa ligar: baixa, ~13 dB abaixo da voz, ao fundo da água e do sopro.
  'pausa-silencio': 0.8,
  'antes-de-dormir': 0.85,
}

/** Sorteia uma faixa evitando as tocadas mais recentemente. */
export function pickMusicTrack(recent: readonly string[], random: () => number = Math.random): MusicTrack {
  const known = new Set(MUSIC_TRACKS.map(t => t.id))
  const blocked = new Set(recent.filter(id => known.has(id)).slice(0, Math.floor(MUSIC_TRACKS.length / 2)))
  const options = MUSIC_TRACKS.filter(t => !blocked.has(t.id))
  const pool = options.length ? options : MUSIC_TRACKS
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
}

/** Sorteia a próxima faixa e registra no histórico local. */
export function drawMusicTrack(): MusicTrack {
  const recent = readJSON<string[]>(HISTORY_KEY, [])
  const safeRecent = Array.isArray(recent) ? recent.filter((id): id is string => typeof id === 'string') : []
  const picked = pickMusicTrack(safeRecent)
  const next = [picked.id, ...safeRecent.filter(id => id !== picked.id)].slice(0, MUSIC_TRACKS.length)
  writeJSON(HISTORY_KEY, next)
  return picked
}

/* ── Reprodutor compartilhado ───────────────────────────────────────── */

const musicEl: HTMLAudioElement | null = typeof Audio !== 'undefined' ? new Audio() : null
if (musicEl) {
  musicEl.preload = 'auto'
  musicEl.loop = true
  musicEl.setAttribute('playsinline', '')
  ;(musicEl as HTMLAudioElement & {playsInline?: boolean}).playsInline = true
}

let graphReady = false
let graphFailed = false
let loopGain: GainNode | null = null
let musicGain: GainNode | null = null
let musicPlaying = false
let musicSeq = 0
let currentSrc = ''
let targetLevel = MUSIC_BASE_LEVEL
let bedFade = 1
let pauseTimer = 0
let unlocked = false
let lastLoopDip = false

function ensureGraph(): AudioContext | null {
  if (!musicEl || graphFailed) return null
  const ctx = audioContext()
  const out = masterNode()
  if (!ctx || !out) return null
  if (graphReady) return ctx
  try {
    const src = ctx.createMediaElementSource(musicEl)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 9500
    lp.Q.value = 0.7
    loopGain = ctx.createGain()
    loopGain.gain.value = 1
    musicGain = ctx.createGain()
    musicGain.gain.value = 0.0001
    src.connect(lp).connect(loopGain).connect(musicGain).connect(out)
    graphReady = true
    return ctx
  } catch {
    graphFailed = true
    loopGain = null
    musicGain = null
    return null
  }
}

function applyGain(level: number, timeConstant: number) {
  const safe = Math.max(0.0001, Math.min(1, level))
  if (musicGain) {
    const ctx = audioContext()
    if (ctx) {
      musicGain.gain.setTargetAtTime(safe, ctx.currentTime, Math.max(0.02, timeConstant))
      return
    }
  }
  if (musicEl) {
    try { musicEl.volume = Math.max(0, Math.min(1, level)) } catch { /* volume somente leitura no iOS */ }
  }
}

if (musicEl) {
  musicEl.addEventListener('timeupdate', () => {
    if (!musicPlaying || !Number.isFinite(musicEl.duration) || musicEl.duration <= 15) return
    const left = musicEl.duration - musicEl.currentTime
    const shouldDip = left <= 2.5
    if (shouldDip === lastLoopDip) return
    lastLoopDip = shouldDip
    if (loopGain) {
      const ctx = audioContext()
      if (ctx) loopGain.gain.setTargetAtTime(shouldDip ? 0.12 : 1, ctx.currentTime, shouldDip ? 0.7 : 0.8)
    } else {
      try {
        musicEl.volume = Math.max(0, Math.min(1, targetLevel * bedFade * (shouldDip ? 0.12 : 1)))
      } catch { /* volume somente leitura no iOS */ }
    }
  })
  musicEl.addEventListener('error', () => {
    // Falha silenciosa: a prática segue normalmente sem interromper a voz ou o timer.
  })
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && musicPlaying && musicEl && musicEl.paused) {
      const ctx = audioContext()
      if (ctx && ctx.state !== 'running') void ctx.resume()
      void musicEl.play().catch(() => {})
    }
  })
}

/** Destrava o <audio> da música dentro do toque do usuário (útil se o usuário ligar no meio da prática). */
export function unlockMusic() {
  if (!musicEl || unlocked || currentSrc) return
  unlocked = true
  primeAudioElement(musicEl)
}

export function startBackgroundMusic(src: string, practiceId: string) {
  if (!musicEl || !src) return
  const ctx = ensureGraph()
  if (ctx && ctx.state !== 'running') void ctx.resume()
  clearTimeout(pauseTimer)
  pauseTimer = 0
  musicSeq++
  musicPlaying = true
  unlocked = true
  targetLevel = MUSIC_BASE_LEVEL * (PRACTICE_MUSIC_TRIM[practiceId] ?? 1)
  if (currentSrc !== src) {
    currentSrc = src
    lastLoopDip = false
    musicEl.src = src
    musicEl.currentTime = 0
    if (loopGain && ctx) loopGain.gain.setValueAtTime(1, ctx.currentTime)
  }
  bedFade = 1
  applyGain(targetLevel * bedFade, 0.6)
  void musicEl.play().catch(() => {})
}

export function pauseBackgroundMusic(fadeSeconds = 0.3) {
  if (!musicEl) return
  const seq = ++musicSeq
  musicPlaying = false
  clearTimeout(pauseTimer)
  applyGain(0.0001, Math.max(0.03, fadeSeconds / 3))
  pauseTimer = window.setTimeout(() => {
    if (seq === musicSeq && !musicPlaying) musicEl.pause()
  }, Math.round((fadeSeconds + 0.08) * 1000))
}

export function stopBackgroundMusic(immediate = false) {
  if (!musicEl) return
  clearTimeout(pauseTimer)
  pauseTimer = 0
  musicSeq++
  musicPlaying = false
  bedFade = 1
  lastLoopDip = false
  if (immediate) {
    if (musicGain) {
      const ctx = audioContext()
      if (ctx) {
        musicGain.gain.cancelScheduledValues(ctx.currentTime)
        musicGain.gain.setValueAtTime(0.0001, ctx.currentTime)
      }
    } else {
      try { musicEl.volume = 0 } catch { /* volume somente leitura no iOS */ }
    }
    musicEl.pause()
    return
  }
  pauseBackgroundMusic(0.3)
}

/** Atenua a cama musical (0..1), usado no final suave de "Antes de Dormir". */
export function setMusicBedFade(amount: number) {
  const clamped = Math.max(0, Math.min(1, amount))
  if (Math.abs(clamped - bedFade) < 0.005) return
  bedFade = clamped
  if (musicPlaying) applyGain(targetLevel * bedFade, 0.25)
}
