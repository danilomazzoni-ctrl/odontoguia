/**
 * Motor de áudio do Portal do Paciente, reaproveitado e enxugado do Fractal
 * (Fractal-Apk · src/features/praticas/audio.ts, guide.ts e demo-sounds.ts):
 *
 * - contexto Web Audio com buffer de reprodução ("playback") e limitador no fim da cadeia,
 *   para nada estalar em aparelhos fracos;
 * - desbloqueio no toque do usuário (iOS Safari): retoma o contexto, toca um buffer mudo e
 *   "aquece" o <audio> compartilhado da narração dentro do mesmo gesto;
 * - sino suave, toque de transição e tom de respiração (sobe ao inspirar, desce ao soltar),
 *   todos sintetizados e sempre com rampas de entrada e saída;
 * - narração pelo <audio> compartilhado (MP3 pré-gerado), que segue tocando com a tela bloqueada;
 * - reserva com a voz do aparelho (Web Speech) e tela acesa (Wake Lock).
 */

type Ctx = AudioContext

let ctx: Ctx | null = null
let master: GainNode | null = null
let muted = false

/** Volume final antes do limitador (o mesmo do Fractal). */
const MASTER = 0.8

function openContext(): Ctx | null {
  const AC = window.AudioContext ?? (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext
  if (!AC) return null
  try { return new AC({latencyHint: 'playback'}) } catch { return new AC() }
}

export function audioContext(): Ctx | null {
  if (ctx) return ctx
  ctx = openContext()
  if (!ctx) return null
  master = ctx.createGain()
  master.gain.value = muted ? 0 : MASTER
  // Limitador suave: sinos, tons e voz somados nunca saturam (saturação soa como estalo).
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.knee.value = 8
  limiter.ratio.value = 10
  limiter.attack.value = 0.004
  limiter.release.value = 0.25
  master.connect(limiter).connect(ctx.destination)
  return ctx
}

/** Saída comum (antes do limitador), usada pela música de fundo. */
export function masterNode(): GainNode | null {
  audioContext()
  return master
}

/** WAV mudo de 0,05 s, para destravar o <audio> no iOS sem baixar nada. */
const SILENT_WAV = (() => {
  const rate = 8000, samples = 400
  const buf = new ArrayBuffer(44 + samples)
  const v = new DataView(buf)
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); v.setUint32(4, 36 + samples, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true)
  w(36, 'data'); v.setUint32(40, samples, true)
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128)
  let bin = ''
  new Uint8Array(buf).forEach(b => { bin += String.fromCharCode(b) })
  return 'data:audio/wav;base64,' + btoa(bin)
})()

/** O <audio> único da narração: criado uma vez e destravado no primeiro toque. */
export const voice: HTMLAudioElement = typeof Audio !== 'undefined' ? new Audio() : ({} as HTMLAudioElement)
if (typeof Audio !== 'undefined') {
  voice.preload = 'auto'
  voice.setAttribute('playsinline', '')
  ;(voice as HTMLAudioElement & {playsInline?: boolean}).playsInline = true
}
let voiceUnlocked = false

/** Destrava um elemento <audio> compartilhado dentro do primeiro toque do usuário (iOS). */
export function primeAudioElement(el: HTMLAudioElement) {
  if (typeof Audio === 'undefined' || el.src) return
  const prevVolume = el.volume
  el.src = SILENT_WAV
  el.volume = 0
  el.play().then(() => { el.pause(); el.volume = prevVolume }).catch(() => { el.volume = prevVolume })
}

/**
 * Chame dentro do toque do usuário (onClick do Play). No iOS, só o que começa dentro do
 * gesto ganha permissão de tocar depois; por isso o contexto e o <audio> são destravados aqui.
 */
export function unlockAudio(primeVoice = true) {
  const c = audioContext()
  if (c) {
    if (c.state !== 'running') void c.resume()
    const src = c.createBufferSource()
    src.buffer = c.createBuffer(1, 1, 22050)
    src.connect(c.destination)
    src.start(0)
  }
  if (primeVoice && !voiceUnlocked && typeof Audio !== 'undefined' && !voice.src) {
    voiceUnlocked = true
    primeAudioElement(voice)
  }
}

export function setMuted(value: boolean) {
  muted = value
  if (ctx && master) master.gain.setTargetAtTime(value ? 0 : MASTER, ctx.currentTime, 0.05)
}
export const isMuted = () => muted

/* ── Sons sintetizados ──────────────────────────────────────────────── */

type Partial = {ratio: number; gain: number; decay: number}

/** Sino suave (parciais inarmônicos com decaimento exponencial), como os timbres do Fractal. */
const BELL: Partial[] = [
  {ratio: 1, gain: 1, decay: 4.2},
  {ratio: 2.01, gain: 0.42, decay: 2.6},
  {ratio: 2.76, gain: 0.26, decay: 2.1},
  {ratio: 4.07, gain: 0.12, decay: 1.4},
  {ratio: 5.43, gain: 0.06, decay: 0.9},
]
const BOWL: Partial[] = [
  {ratio: 1, gain: 1, decay: 6.5},
  {ratio: 2.71, gain: 0.34, decay: 4.2},
  {ratio: 5.15, gain: 0.12, decay: 2.4},
]
const CHIME: Partial[] = [
  {ratio: 1, gain: 1, decay: 1.4},
  {ratio: 3, gain: 0.18, decay: 0.6},
]

function strike(partials: Partial[], freq: number, level: number, when = 0) {
  const c = audioContext()
  if (!c || !master || muted) return
  const t0 = c.currentTime + 0.02 + when
  const out = c.createGain()
  out.gain.value = level
  out.connect(master)
  let longest = 0
  for (const p of partials) {
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.value = freq * p.ratio
    const g = c.createGain()
    // Ataque de 8 ms: sem clique no começo.
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(p.gain, t0 + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay)
    o.connect(g).connect(out)
    o.start(t0)
    o.stop(t0 + p.decay + 0.05)
    longest = Math.max(longest, p.decay)
  }
  setTimeout(() => out.disconnect(), (longest + when + 0.4) * 1000)
}

/** Sino de início e fim de prática. */
export const bell = (level = 0.22) => strike(BELL, 528, level)
/** Tigela grave e longa, para o fim da pausa em silêncio. */
export const bowl = (level = 0.26) => strike(BOWL, 196, level)
/** Toque curto de transição (troca de quadrante no timer de escovação). */
export const chime = (level = 0.18, pitch = 784) => strike(CHIME, pitch, level)
/** Dois toques ascendentes: conclusão. */
export function done(level = 0.18) {
  strike(CHIME, 659, level)
  strike(CHIME, 988, level, 0.22)
}

/**
 * Tom de respiração do Fractal, discreto: sobe ao inspirar, fica parado na pausa e desce
 * ao soltar. No zumbido ele quase some, para a pessoa escutar o próprio som.
 */
export function breathTone(phase: 'inhale' | 'hold' | 'exhale', seconds: number, opts: {level?: number; hum?: boolean} = {}) {
  const c = audioContext()
  if (!c || !master || muted || seconds <= 0) return
  const level = (opts.level ?? 0.05) * (opts.hum ? 0.35 : 1)
  const t0 = c.currentTime + 0.02
  const t1 = t0 + seconds
  const lo = 174.6, hi = 233.1
  const from = phase === 'inhale' ? lo : hi
  const to = phase === 'inhale' ? hi : phase === 'exhale' ? lo : hi
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(level, t0 + Math.min(0.9, seconds * 0.3))
  g.gain.setValueAtTime(level, Math.max(t0 + 0.9, t1 - Math.min(1.1, seconds * 0.35)))
  g.gain.exponentialRampToValueAtTime(0.0001, t1)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 900
  g.connect(lp).connect(master)
  for (const [type, mult, gain] of [['sine', 1, 1], ['triangle', 2.003, 0.18]] as const) {
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(from * mult, t0)
    o.frequency.exponentialRampToValueAtTime(to * mult, t1)
    const og = c.createGain()
    og.gain.value = gain
    o.connect(og).connect(g)
    o.start(t0)
    o.stop(t1 + 0.05)
  }
  setTimeout(() => { g.disconnect(); lp.disconnect() }, (seconds + 0.5) * 1000)
}

/* ── Voz do aparelho (reserva, quando o MP3 ainda não existe) ─────────── */

let ptVoice: SpeechSynthesisVoice | null | undefined

function pickVoice() {
  if (ptVoice !== undefined || typeof speechSynthesis === 'undefined') return ptVoice ?? null
  const voices = speechSynthesis.getVoices()
  if (!voices.length) return null
  const pt = voices.filter(v => v.lang?.toLowerCase().startsWith('pt'))
  ptVoice = pt.find(v => /br/i.test(v.lang) && /(francisca|thalita|luciana|natural|neural|google)/i.test(v.name)) ?? pt.find(v => /br/i.test(v.lang)) ?? pt[0] ?? null
  return ptVoice
}

/** Ruído rosado de 2 s (em loop), base do som de sopro. Gerado uma vez por contexto. */
let airBuffer: AudioBuffer | null = null
function airNoise(c: Ctx): AudioBuffer {
  if (airBuffer && airBuffer.sampleRate === c.sampleRate) return airBuffer
  const len = Math.floor(c.sampleRate * 2)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  // Filtro de Paul Kellet: ruído rosado, mais macio que o branco (soa como ar, não como chiado).
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  // Emenda do loop sem clique: as pontas se cruzam em 50 ms.
  const x = Math.floor(c.sampleRate * 0.05)
  for (let i = 0; i < x; i++) {
    const k = i / x
    d[len - x + i] = d[len - x + i] * (1 - k) + d[i] * k
  }
  airBuffer = buf
  return buf
}

/**
 * Sopro leve que guia a respiração (Pausa em Silêncio): ao inspirar, o ar sobe e clareia;
 * ao soltar, desce mais grave e se apaga devagar. Sempre baixo, por baixo da voz.
 */
export function breathAir(phase: 'inhale' | 'hold' | 'exhale', seconds: number, opts: {level?: number} = {}) {
  const c = audioContext()
  if (!c || !master || muted || seconds <= 0 || phase === 'hold') return
  const inhale = phase === 'inhale'
  const level = (opts.level ?? 0.16) * (inhale ? 0.8 : 1)
  const t0 = c.currentTime + 0.02
  const t1 = t0 + seconds

  const src = c.createBufferSource()
  src.buffer = airNoise(c)
  src.loop = true
  src.loopStart = 0
  src.loopEnd = src.buffer.duration

  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = inhale ? 0.9 : 0.7
  band.frequency.setValueAtTime(inhale ? 520 : 980, t0)
  band.frequency.exponentialRampToValueAtTime(inhale ? 1250 : 360, t1)

  const soft = c.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = inhale ? 2600 : 1800

  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  if (inhale) {
    // Entra crescendo e some pouco antes da virada.
    g.gain.exponentialRampToValueAtTime(level, t0 + seconds * 0.7)
    g.gain.exponentialRampToValueAtTime(0.0001, t1 - 0.05)
  } else {
    // Sai com corpo e se apaga devagar até o fim da expiração.
    g.gain.exponentialRampToValueAtTime(level, t0 + Math.min(0.8, seconds * 0.18))
    g.gain.exponentialRampToValueAtTime(level * 0.35, t0 + seconds * 0.7)
    g.gain.exponentialRampToValueAtTime(0.0001, t1 - 0.05)
  }

  src.connect(band).connect(soft).connect(g).connect(master)
  src.start(t0, Math.random() * 1.5)
  src.stop(t1 + 0.05)
  src.onended = () => { src.disconnect(); band.disconnect(); soft.disconnect(); g.disconnect() }
}

export const deviceVoiceAvailable = () => typeof speechSynthesis !== 'undefined'

export function speakDevice(text: string, rate = 0.92) {
  if (!deviceVoiceAvailable() || !text || muted) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'pt-BR'
  u.rate = rate
  u.pitch = 0.98
  const v = pickVoice()
  if (v) u.voice = v
  speechSynthesis.speak(u)
}

export const deviceSpeaking = () => deviceVoiceAvailable() && speechSynthesis.speaking

export function stopDeviceVoice() {
  if (deviceVoiceAvailable()) speechSynthesis.cancel()
}

/* ── Tela acesa e vibração ──────────────────────────────────────────── */

type Sentinel = {release: () => Promise<void>}
let lock: Sentinel | null = null
let wantLock = false

export async function keepAwake(on: boolean) {
  wantLock = on
  const wl = (navigator as Navigator & {wakeLock?: {request: (t: 'screen') => Promise<Sentinel>}}).wakeLock
  if (!wl) return
  try {
    if (on && !lock) lock = await wl.request('screen')
    if (!on && lock) { await lock.release(); lock = null }
  } catch { lock = null }
}

if (typeof document !== 'undefined') {
  // O sistema solta a trava quando a aba some; volta a pedir ao retornar.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (wantLock) { lock = null; void keepAwake(true) }
      if (ctx && ctx.state !== 'running') void ctx.resume()
    }
  })
}

export function vibrate(pattern: number | number[]) {
  // Só depois de um toque real na página (o navegador bloqueia e reclama antes disso).
  const activation = (navigator as Navigator & {userActivation?: {hasBeenActive: boolean}}).userActivation
  if (activation && !activation.hasBeenActive) return
  try { navigator.vibrate?.(pattern) } catch { /* sem vibração */ }
}

/** O MP3 pré-gerado existe? (O servidor de SPA devolve HTML para arquivos ausentes.) */
const audioCheck = new Map<string, Promise<boolean>>()
export function audioExists(url: string): Promise<boolean> {
  let p = audioCheck.get(url)
  if (!p) {
    p = fetch(url, {method: 'HEAD', cache: 'no-store'})
      .then(r => r.ok && (r.headers.get('content-type') ?? '').startsWith('audio'))
      .catch(() => false)
    audioCheck.set(url, p)
  }
  return p
}
