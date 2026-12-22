import {useEffect, useRef} from 'react'
/**
 * Ritmo de desenho (Fractal · frame-pace.ts): cerca de 30 quadros por segundo. A respiração é
 * lenta e 30 quadros bastam; redesenhar a 120 Hz disputa CPU com o áudio nos aparelhos fracos.
 */
const FRAME_GAP_MS = 1000 / 30 - 3
const frameDue = (now: number, last: number) => !last || now - last >= FRAME_GAP_MS

/**
 * Base das cenas em canvas (reaproveitada do Fractal): uma tela de 300 × 340 unidades que lê,
 * a cada quadro, o estado do palco acima dela (o player `.immersive`): --breath (quanto ar,
 * de 0 a 1), data-phase, data-mark (zumbido), data-segment, data-focus (região do rosto ou do
 * corpo em foco), data-open (narina aberta), data-rhythm, --phase-progress, --seg-progress,
 * data-seconds e a classe is-paused.
 */

export const W = 300
export const H = 340

export type Stage = {
  /** Quanto ar nos pulmões, de 0 (vazio) a 1 (cheio). */
  breath: number
  phase: string
  /** Trecho da fase: zumbido ou vazio. */
  mark: string
  /** Região em foco na etapa (labios, dentes, masseter…). */
  focus: string
  /** Narina aberta na respiração alternada. */
  open: string
  /** Quanto da etapa já passou, de 0 a 1. */
  segProgress: number
  segment: number
  variant: string
  natural: boolean
  pulse: boolean
  paused: boolean
  /** Segundos desde a última troca de fase ou de trecho (parado na pausa). */
  since: number
  /** Fase ou trecho trocou neste quadro. */
  changed: boolean
  /** Quanto da fase (ou do trecho) atual já passou, de 0 a 1; NaN se o palco não informar. */
  phaseProgress: number
  /** Duração da fase atual em segundos, quando o palco informa (só na sessão); senão NaN. */
  seconds: number
  reduced: boolean
}

export type StageDraw = (g: CanvasRenderingContext2D, s: Stage, t: number, dt: number) => void

export function useStageCanvas(draw: StageDraw) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const host = canvas.closest<HTMLElement>('.immersive')
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let scale = 1
    let frame = 0
    let last = 0
    let t = 0
    let key = ''
    let since = 0
    const size = () => {
      const box = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.round(box.width * dpr))
      canvas.height = Math.max(1, Math.round(box.height * dpr))
      scale = canvas.width / W
    }
    size()
    const observer = new ResizeObserver(size)
    observer.observe(canvas)
    const read = (name: string) => parseFloat(host?.style.getPropertyValue(name) ?? '')
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!frameDue(now, last)) return
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      const d = host?.dataset ?? {}
      const paused = host?.classList.contains('is-paused') ?? false
      const step = paused ? 0 : dt
      const phase = d.phase ?? 'inhale'
      const mark = d.mark ?? ''
      const nextKey = phase + '|' + mark + '|' + (d.segment ?? '')
      const changed = nextKey !== key
      if (changed) { key = nextKey; since = 0 } else since += step
      t += step
      const breath = read('--breath')
      const stage: Stage = {
        breath: Number.isFinite(breath) ? Math.min(1, Math.max(0, breath)) : 0.5,
        phase,
        mark,
        focus: d.focus ?? '',
        open: d.open ?? 'both',
        segProgress: read('--seg-progress'),
        segment: Number(d.segment ?? 0) || 0,
        variant: d.variant ?? '',
        natural: d.rhythm === 'natural',
        // A demonstração não marca o ritmo pulsado; os trechos do pulso bastam para reconhecê-lo.
        pulse: d.rhythm === 'pulse' || mark === 'pulso' || mark === 'solta',
        paused,
        since,
        changed,
        phaseProgress: read('--phase-progress'),
        seconds: d.seconds ? Number(d.seconds) : NaN,
        reduced,
      }
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, canvas.width, canvas.height)
      g.setTransform(scale, 0, 0, scale, 0, 0)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      drawRef.current(g, stage, t, step)
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [])
  return ref
}

/* ── Ferramentas de desenho ─────────────────────────────────────────── */

export type RGB = readonly [number, number, number]
export type Pt = readonly [number, number]

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Curva em S de 0 a 1. */
export const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x))
export const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
export const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`
export const mix = (a: RGB, b: RGB, k: number): RGB => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))]
/** Aproxima um valor do alvo num ritmo independente da taxa de quadros. */
export const follow = (value: number, target: number, rate: number, dt: number) => value + (target - value) * (1 - Math.exp(-rate * dt))

/** Brilho redondo e macio (usar com 'lighter' para somar luz). */
export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  if (a <= 0.004 || r <= 0.5) return
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, rgba(c, a))
  gr.addColorStop(0.35, rgba(c, a * 0.4))
  gr.addColorStop(1, rgba(c, 0))
  g.fillStyle = gr
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}

/** Traço com halo: uma passada larga e fraca, outra fina e nítida. Sem shadowBlur, que pesa no Android. */
export function neon(g: CanvasRenderingContext2D, path: Path2D, c: RGB, width: number, a: number) {
  if (a <= 0.004) return
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = rgba(c, a * 0.14)
  g.lineWidth = width * 5
  g.stroke(path)
  g.strokeStyle = rgba(c, a)
  g.lineWidth = width
  g.stroke(path)
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  if (a <= 0.004) return
  g.fillStyle = rgba(c, a)
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}

export type Spline = {at: (u: number) => Pt; path: Path2D; length: number}

/** Curva suave pelos pontos (Catmull-Rom), percorrida por comprimento de arco de 0 a 1. */
export function spline(points: readonly Pt[], samples = 120): Spline {
  const pts: [number, number][] = []
  const n = points.length
  const per = Math.ceil(samples / Math.max(1, n - 1))
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(n - 1, i + 2)]
    for (let k = 0; k < per; k++) {
      const t = k / per
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  pts.push([points[n - 1][0], points[n - 1][1]])
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const length = acc[acc.length - 1]
  const path = new Path2D()
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1])
  const at = (u: number): Pt => {
    const target = clamp(u) * length
    let lo = 0
    let hi = acc.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (acc[mid] < target) lo = mid
      else hi = mid
    }
    const k = (target - acc[lo]) / (acc[hi] - acc[lo] || 1)
    return [lerp(pts[lo][0], pts[hi][0], k), lerp(pts[lo][1], pts[hi][1], k)]
  }
  return {at, path, length}
}

/** Pequena variação determinística por índice, para não depender de Math.random a cada quadro. */
export const hash = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
