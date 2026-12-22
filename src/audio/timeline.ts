import {CUES, cyclePhases, type CueKey, type CyclePhase, type Focus, type Rhythm, type Segment} from '../data/practices.ts'

/**
 * Linha do tempo de uma prática: a partir dos segundos decorridos, diz em que etapa,
 * fase da respiração e ponto do ciclo a pessoa está. Simplificação do plano de sessão
 * do Fractal (src/features/praticas/plan.ts): ciclos contínuos entre etapas com o mesmo
 * ritmo, sem retenções longas.
 */

export type StagePhase = 'inhale' | 'hold' | 'exhale' | 'natural' | 'silence'

export type TimelineState = {
  segIndex: number
  seg: Segment
  segStart: number
  segElapsed: number
  segProgress: number
  phase: StagePhase
  /** Muda a cada fase (ou etapa): serve para disparar deixas e sons. */
  phaseKey: string
  phaseSeconds: number
  phaseProgress: number
  /** Ar nos pulmões, de 0 a 1. */
  breath: number
  mark: '' | 'zumbido'
  open: 'left' | 'right' | 'both'
  focus: Focus
  /** Deixa de voz desta fase, quando a etapa pede (primeiros ciclos). */
  cue?: CueKey
  /** Texto curto da fase ("Inspire pelo nariz") ou o título da etapa. */
  label: string
  /** Número do ciclo dentro da etapa, contado a partir de 1 (0 sem ritmo). */
  cycle: number
  finished: boolean
}

export type Timeline = {
  segments: Segment[]
  total: number
  starts: number[]
  runStarts: number[]
  at: (elapsed: number) => TimelineState
}

const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))
const sameRhythm = (a?: Rhythm, b?: Rhythm) => Boolean(a && b && a.inspira === b.inspira && a.expira === b.expira && (a.segura ?? 0) === (b.segura ?? 0) && a.marca === b.marca && Boolean(a.narinas) === Boolean(b.narinas))

export function buildTimeline(segments: Segment[]): Timeline {
  const starts: number[] = []
  let acc = 0
  for (const s of segments) { starts.push(acc); acc += s.segundos }
  const total = acc
  // Início do bloco ritmado: etapas seguidas com o mesmo ritmo continuam o mesmo ciclo.
  const runStarts = segments.map((s, i) => {
    let j = i
    while (j > 0 && s.ritmo && sameRhythm(segments[j - 1].ritmo, s.ritmo)) j--
    return starts[j]
  })
  const cycles = segments.map(s => (s.ritmo ? cyclePhases(s.ritmo) : null))

  const at = (elapsed: number): TimelineState => {
    const t = Math.min(total, Math.max(0, elapsed))
    let i = 0
    while (i < segments.length - 1 && t >= starts[i + 1]) i++
    const seg = segments[i]
    const segStart = starts[i]
    const segElapsed = t - segStart
    const segProgress = seg.segundos ? Math.min(1, segElapsed / seg.segundos) : 1
    const base = {segIndex: i, seg, segStart, segElapsed, segProgress, focus: seg.foco ?? 'rosto', finished: elapsed >= total}
    const cycle = cycles[i]
    if (!cycle || !seg.ritmo) {
      const silent = Boolean(seg.silencio)
      const period = silent ? 14 : 10
      return {
        ...base,
        phase: silent ? 'silence' : 'natural',
        phaseKey: `${i}`,
        phaseSeconds: seg.segundos,
        phaseProgress: segProgress,
        // Respiração livre: o desenho acompanha uma onda lenta, sem marcar ritmo.
        breath: 0.5 + (silent ? 0.12 : 0.3) * Math.sin((2 * Math.PI * t) / period),
        mark: '',
        open: 'both',
        label: seg.titulo,
        cycle: 0,
      }
    }
    const cycleLen = cycle.reduce((s, p) => s + p.seconds, 0)
    const runT = t - runStarts[i]
    const cycleAbs = Math.floor(runT / cycleLen)
    let into = runT - cycleAbs * cycleLen
    let k = 0
    while (k < cycle.length - 1 && into >= cycle[k].seconds) { into -= cycle[k].seconds; k++ }
    const ph: CyclePhase = cycle[k]
    const p = ph.seconds ? into / ph.seconds : 1
    const breath = ph.phase === 'inhale' ? ease(p) : ph.phase === 'exhale' ? 1 - ease(p) : 1
    const firstCycleOfSeg = Math.floor((segStart - runStarts[i]) / cycleLen)
    const cycleInSeg = cycleAbs - firstCycleOfSeg
    return {
      ...base,
      phase: ph.phase,
      phaseKey: `${i}:${cycleAbs}:${k}`,
      phaseSeconds: ph.seconds,
      phaseProgress: p,
      breath,
      mark: ph.mark,
      open: ph.open,
      cue: seg.deixas && cycleInSeg < seg.deixas ? ph.cue : undefined,
      label: CUES[ph.cue],
      cycle: cycleInSeg + 1,
    }
  }

  return {segments, total, starts, runStarts, at}
}

export const formatTime = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
