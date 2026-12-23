import {useCallback, useEffect, useMemo, useRef, useState, type RefObject} from 'react'
import {audioFileFor, CUES, segmentsFor, type Practice} from '../data/practices.ts'
import {buildTimeline, type TimelineState} from './timeline.ts'
import {audioExists, bell, bowl, breathAir, breathTone, deviceSpeaking, keepAwake, speakDevice, stopDeviceVoice, unlockAudio, vibrate, voice} from './engine.ts'
import {pauseAmbient, preloadAmbient, startAmbient, stopAmbient} from './ambient.ts'
import {drawMusicTrack, pauseBackgroundMusic, setMusicBedFade, startBackgroundMusic, stopBackgroundMusic, unlockMusic, type MusicTrack} from './music.ts'

/**
 * Sessão de uma prática (reaproveita a lógica da sessão imersiva do Fractal, enxugada):
 *
 * - Com o MP3 pré-gerado em /audio, o relógio é o próprio <audio> (voz e animação juntas, e a
 *   narração segue com a tela bloqueada).
 * - Sem o MP3, um cronômetro preciso (performance.now) conduz a prática, com sino suave, tom de
 *   respiração e, se a pessoa quiser, a voz do aparelho lendo o roteiro.
 * - A cada quadro, o estado da respiração vai para o palco (.immersive) como CSS variables e
 *   data-attributes: as cenas de luz e as ondas fractais leem dali, sem re-render do React.
 */

export type SessionOptions = {guideTone: boolean; deviceVoice: boolean; music: boolean; narration?: boolean}

/** Nível do som ambiente (o arquivo está em -28,6 LUFS; a voz, em -19,6). */
const AMBIENT_LEVEL = 0.8

export function usePracticeSession(practice: Practice, minutes: number | undefined, stage: RefObject<HTMLElement | null>, opts: SessionOptions) {
  const segments = useMemo(() => segmentsFor(practice, minutes), [practice, minutes])
  const timeline = useMemo(() => buildTimeline(segments), [segments])
  const audioUrl = audioFileFor(practice, minutes)
  const [hasMp3, setHasMp3] = useState<boolean | null>(null)
  const [playing, setPlaying] = useState(false)
  const [finished, setFinished] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [state, setState] = useState<TimelineState>(() => timeline.at(0))
  const [musicTrack, setMusicTrack] = useState<MusicTrack>(() => drawMusicTrack())

  const clock = useRef({base: 0, startedAt: 0, running: false})
  const last = useRef({phaseKey: '', seg: -1, ui: 0})
  const optsRef = useRef(opts)
  optsRef.current = opts
  const trackRef = useRef(musicTrack)
  trackRef.current = musicTrack
  const prevMusic = useRef(opts.music)
  const mp3 = useRef(false)
  const urlRef = useRef(audioUrl)
  urlRef.current = audioUrl
  /** O <audio> compartilhado está com o MP3 desta prática? */
  const ownsVoice = () => mp3.current && Boolean(voice.src) && voice.src.endsWith(urlRef.current)

  // Som ambiente: baixa cedo para entrar junto com o primeiro toque.
  useEffect(() => { if (practice.ambiente) preloadAmbient(practice.ambiente) }, [practice.ambiente])

  // Voz da narração ligada/desligada (só nesta sessão: o <audio> é compartilhado).
  useEffect(() => {
    if (typeof Audio === 'undefined') return
    voice.muted = opts.narration === false
    if (opts.narration === false) stopDeviceVoice()
  }, [opts.narration])

  useEffect(() => {
    let alive = true
    setHasMp3(null)
    void audioExists(audioUrl).then(ok => { if (alive) { setHasMp3(ok); mp3.current = ok } })
    return () => { alive = false }
  }, [audioUrl])

  // Nova duração (pausa em silêncio): recomeça do zero.
  useEffect(() => {
    clock.current = {base: 0, startedAt: 0, running: false}
    last.current = {phaseKey: '', seg: -1, ui: 0}
    setElapsed(0)
    setFinished(false)
    setState(timeline.at(0))
  }, [timeline])

  const now = useCallback(() => {
    if (ownsVoice() && (voice.currentTime > 0 || !voice.paused)) return voice.currentTime
    const c = clock.current
    return c.running ? c.base + (performance.now() - c.startedAt) / 1000 : c.base
  }, [])

  /** Grava o estado da respiração no palco (lido pelas cenas a cada quadro). */
  const paint = useCallback((st: TimelineState, paused: boolean) => {
    const el = stage.current
    if (!el) return
    el.style.setProperty('--breath', st.breath.toFixed(4))
    el.style.setProperty('--phase-progress', st.phaseProgress.toFixed(4))
    el.style.setProperty('--seg-progress', st.segProgress.toFixed(4))
    const d = el.dataset
    const phase = st.phase === 'natural' || st.phase === 'silence' ? 'natural' : st.phase
    if (d.phase !== phase) d.phase = phase
    if (d.mark !== st.mark) d.mark = st.mark
    if (d.segment !== String(st.segIndex)) d.segment = String(st.segIndex)
    if (d.focus !== st.focus) d.focus = st.focus
    if (d.open !== st.open) d.open = st.open
    const rhythm = st.phase === 'natural' || st.phase === 'silence' ? 'natural' : 'paced'
    if (d.rhythm !== rhythm) d.rhythm = rhythm
    d.seconds = String(st.phaseSeconds)
    el.classList.toggle('is-paused', paused)
  }, [stage])

  /** O que acontece quando uma fase (ou etapa) começa, durante a reprodução. */
  const onPhase = useCallback((st: TimelineState, prevSeg: number) => {
    const o = optsRef.current
    const newSeg = st.segIndex !== prevSeg
    // Pausa na represa: a tigela marca a volta.
    if (newSeg && prevSeg >= 0 && practice.cena === 'represa' && st.seg.id === 'voltar') bowl(0.2)
    if ((st.phase === 'inhale' || st.phase === 'exhale' || st.phase === 'hold') && o.guideTone) {
      // Na represa, quem guia é um sopro leve; nas demais, o tom que sobe e desce.
      if (practice.cena === 'represa') breathAir(st.phase, st.phaseSeconds)
      else breathTone(st.phase, st.phaseSeconds, {hum: st.mark === 'zumbido'})
    }
    if (st.phase === 'inhale' || st.phase === 'exhale') vibrate(st.phase === 'inhale' ? 18 : [12, 60, 12])
    if (!mp3.current && o.deviceVoice && o.narration !== false) {
      if (newSeg && st.seg.fala) { stopDeviceVoice(); speakDevice(st.seg.fala) }
      else if (st.cue && !deviceSpeaking()) speakDevice(CUES[st.cue], 0.9)
    }
  }, [practice.cena, timeline])

  const finish = useCallback(() => {
    clock.current = {base: timeline.total, startedAt: 0, running: false}
    if (ownsVoice()) voice.pause()
    pauseBackgroundMusic(2.2)
    pauseAmbient(3)
    stopDeviceVoice()
    void keepAwake(false)
    bell(0.2)
    setPlaying(false)
    setFinished(true)
  }, [timeline.total])

  // Laço de quadros: lê o relógio, pinta o palco e dispara as fases.
  useEffect(() => {
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const t = now()
      const st = timeline.at(t)
      paint(st, !playing)
      if (playing && practice.id === 'antes-de-dormir') {
        const left = timeline.total - t
        setMusicBedFade(left <= 30 ? Math.max(0, left / 30) : 1)
      }
      if (st.phaseKey !== last.current.phaseKey) {
        const prevSeg = last.current.seg
        last.current.phaseKey = st.phaseKey
        last.current.seg = st.segIndex
        setState(st)
        if (playing) onPhase(st, prevSeg)
      }
      const ms = performance.now()
      if (ms - last.current.ui > 240) { last.current.ui = ms; setElapsed(t) }
      if (playing && t >= timeline.total - 0.05) finish()
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, timeline, practice.id, now, paint, onPhase, finish])

  // Narração terminou antes do previsto (MP3 um pouco mais curto): encerra junto.
  useEffect(() => {
    const ended = () => { if (ownsVoice()) finish() }
    voice.addEventListener('ended', ended)
    return () => voice.removeEventListener('ended', ended)
  }, [finish])

  // Liga/desliga a música de fundo durante a sessão.
  useEffect(() => {
    const changed = prevMusic.current !== opts.music
    prevMusic.current = opts.music
    if (!playing || !changed) return
    if (opts.music) {
      startBackgroundMusic(trackRef.current.src, practice.id)
      if (practice.id === 'antes-de-dormir') {
        const left = timeline.total - now()
        setMusicBedFade(left <= 30 ? Math.max(0, left / 30) : 1)
      }
    } else {
      pauseBackgroundMusic(0.35)
    }
  }, [opts.music, playing, practice.id, timeline.total, now])

  /** Precisa ser chamado dentro do toque (iOS). */
  const play = useCallback(() => {
    const fromStart = finished || now() <= 0.05
    let activeTrack = trackRef.current
    if (finished) {
      activeTrack = drawMusicTrack()
      setMusicTrack(activeTrack)
      trackRef.current = activeTrack
      clock.current = {base: 0, startedAt: 0, running: false}
      setFinished(false)
      last.current.phaseKey = ''
    }
    unlockAudio(!mp3.current)
    const target = fromStart ? 0 : now()
    if (optsRef.current.music) {
      startBackgroundMusic(activeTrack.src, practice.id)
      if (practice.id === 'antes-de-dormir') {
        const left = timeline.total - target
        setMusicBedFade(left <= 30 ? Math.max(0, left / 30) : 1)
      }
    } else {
      unlockMusic()
    }
    if (practice.ambiente) void startAmbient(practice.ambiente, AMBIENT_LEVEL)
    if (mp3.current) {
      if (!voice.src.endsWith(audioUrl)) {
        voice.src = audioUrl
        voice.addEventListener('loadedmetadata', () => { voice.currentTime = target }, {once: true})
      }
      try { voice.currentTime = target } catch { /* ainda sem metadados: o ouvinte acima ajusta */ }
      void voice.play().catch(() => { /* o navegador recusou: a pessoa toca de novo */ })
    } else {
      clock.current = {base: fromStart ? 0 : clock.current.base, startedAt: performance.now(), running: true}
    }
    if (fromStart) { bell(0.16); last.current.seg = -1; last.current.phaseKey = '' }
    void keepAwake(true)
    setPlaying(true)
  }, [audioUrl, finished, now, practice.id, practice.ambiente, timeline.total])

  const pause = useCallback(() => {
    clock.current = {base: now(), startedAt: 0, running: false}
    if (ownsVoice()) voice.pause()
    pauseBackgroundMusic(0.25)
    pauseAmbient(0.6)
    stopDeviceVoice()
    void keepAwake(false)
    setPlaying(false)
  }, [now])

  const seek = useCallback((to: number) => {
    const t = Math.min(timeline.total - 0.5, Math.max(0, to))
    if (ownsVoice()) voice.currentTime = t
    if (practice.id === 'antes-de-dormir') {
      const left = timeline.total - t
      setMusicBedFade(left <= 30 ? Math.max(0, left / 30) : 1)
    }
    clock.current = {base: t, startedAt: performance.now(), running: clock.current.running}
    stopDeviceVoice()
    setFinished(false)
    setElapsed(t)
  }, [timeline.total, practice.id])

  const skip = useCallback((delta: number) => seek(now() + delta), [seek, now])

  // Sai da prática: para tudo.
  useEffect(() => () => {
    voice.pause()
    voice.muted = false
    stopBackgroundMusic(true)
    stopAmbient(true)
    stopDeviceVoice()
    void keepAwake(false)
  }, [])

  // Controles na tela de bloqueio (Media Session).
  useEffect(() => {
    const ms = navigator.mediaSession
    if (!ms) return
    try {
      ms.metadata = new MediaMetadata({title: practice.titulo, artist: 'Portal do Paciente', album: 'Alívio Somático', artwork: [{src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png'}]})
      ms.setActionHandler('play', () => play())
      ms.setActionHandler('pause', () => pause())
      ms.setActionHandler('seekbackward', () => skip(-10))
      ms.setActionHandler('seekforward', () => skip(10))
    } catch { /* navegador sem suporte completo */ }
    return () => {
      try { for (const a of ['play', 'pause', 'seekbackward', 'seekforward'] as MediaSessionAction[]) ms.setActionHandler(a, null) } catch { /* nada */ }
    }
  }, [practice.titulo, play, pause, skip])

  return {timeline, state, elapsed, total: timeline.total, playing, finished, hasMp3, musicTrack, play, pause, seek, skip}
}
