import {JAW_PIVOT, type V3} from '../holo/holo.ts'
import {bloom, PEARL, type At} from '../holo/kit.ts'
import {rgba, type RGB} from '../holo/stage-canvas.ts'

/**
 * Pontos orofaciais na cabeça de vidro (mesmas unidades de holo.ts: altura da cabeça = 2,
 * y para cima, z para a frente, a direita da pessoa em -x). Usados pelas cenas para pôr os
 * feixes de luz e os rótulos no lugar certo: lábios, dentes, língua, masseter, têmporas,
 * articulação (ATM), nuca e ombros.
 */

const MID = -0.028

export const F = {
  lipR: [-0.085, 0.078, 0.53] as V3,
  lipL: [0.032, 0.078, 0.53] as V3,
  lipMid: [MID, 0.078, 0.565] as V3,
  /** ATM: a articulação, logo à frente da orelha. */
  tmjR: [-0.43, 0.22, 0.04] as V3,
  tmjL: [0.375, 0.22, 0.04] as V3,
  /** Centro do masseter (lateral do rosto, entre a ATM e o ângulo da mandíbula). */
  massR: [-0.41, 0.03, 0.17] as V3,
  massL: [0.355, 0.03, 0.17] as V3,
  tempR: [-0.45, 0.58, 0.14] as V3,
  tempL: [0.395, 0.58, 0.14] as V3,
  /** Onde a ponta da língua repousa: logo atrás dos dentes da frente, no céu da boca. */
  palate: [MID, 0.125, 0.45] as V3,
  forehead: [MID, 0.68, 0.5] as V3,
  nape: [MID, 0.02, -0.4] as V3,
  nostrilR: [-0.075, 0.2, 0.6] as V3,
  nostrilL: [0.015, 0.2, 0.6] as V3,
  glottis: [MID, -0.3, 0.1] as V3,
}

/** Onde um ponto da mandíbula vai parar com a boca entreaberta (o mesmo giro do queixo no 3D). */
export function jawPoint(p: V3, jaw: number): V3 {
  const ang = 0.42 * jaw
  const y = p[1] - JAW_PIVOT[1], z = p[2] - JAW_PIVOT[2]
  return [p[0], JAW_PIVOT[1] + y * Math.cos(ang) - z * Math.sin(ang), JAW_PIVOT[2] + y * Math.sin(ang) + z * Math.cos(ang)]
}

/**
 * Arcada vista por dentro do vidro (raio-X): a de cima fica parada; a de baixo desce com o
 * afastamento (gap, exagerado para ser visível na tela) e com o giro da mandíbula.
 */
export function teethArc(upper: boolean, gap: number, n = 28): V3[] {
  const out: V3[] = []
  for (let i = 0; i <= n; i++) {
    const th = -1.28 + (2.56 * i) / n
    const x = MID + 0.185 * Math.sin(th)
    const z = 0.2 + 0.29 * Math.cos(th * 0.92)
    const y = upper ? 0.092 : 0.078 - gap * (0.55 + 0.45 * Math.cos(th * 0.5))
    out.push([x, y, z])
  }
  return out
}

/** Dentes como pequenos traços verticais ao longo da arcada (16 por arcada). */
export function teethTicks(upper: boolean, gap: number): [V3, V3][] {
  const arc = teethArc(upper, gap, 15)
  const h = upper ? 0.05 : -0.045
  return arc.map(p => [p, [p[0], p[1] + h, p[2] - 0.004] as V3])
}

/** A língua em corte (de perfil): do fundo da boca até a ponta no céu da boca. */
export function tongueCurve(lift: number): V3[] {
  const tip: V3 = [MID, 0.098 + 0.03 * lift, 0.43 + 0.02 * lift]
  return [
    [MID, -0.06, 0.12],
    [MID, 0.0, 0.17],
    [MID, 0.055, 0.25],
    [MID, 0.072 + 0.01 * lift, 0.34],
    tip,
  ]
}

/** Fibras do masseter: do arco do zigomático até o ângulo da mandíbula. */
export function masseterFibers(side: -1 | 1): V3[][] {
  // Meia largura do rosto na altura do masseter, a partir da linha do meio (x = MID).
  const half = side < 0 ? 0.385 : 0.385
  const fibers: V3[][] = []
  for (let i = 0; i < 6; i++) {
    const k = i / 5
    const top: V3 = [MID + side * half * 1.04, 0.2 - 0.01 * k, 0.3 - 0.17 * k]
    const bottom: V3 = [MID + side * half * 0.98, -0.13 + 0.02 * k, 0.21 - 0.16 * k]
    const mid: V3 = [MID + side * half * 1.07, (top[1] + bottom[1]) / 2, (top[2] + bottom[2]) / 2 + 0.01]
    fibers.push([top, mid, bottom])
  }
  return fibers
}

/** Fibras do temporal: um leque na têmpora que converge para baixo, rumo à mandíbula. */
export function temporalFibers(side: -1 | 1): V3[][] {
  const x = MID + side * 0.43
  const fibers: V3[][] = []
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + (1.8 * i) / 6
    const top: V3 = [x, 0.6 + 0.16 * Math.cos(a), 0.08 + 0.28 * Math.sin(a)]
    const mid: V3 = [x * 1.01, 0.42 + 0.06 * Math.cos(a), 0.12 + 0.12 * Math.sin(a)]
    const bottom: V3 = [x * 0.96, 0.25, 0.15]
    fibers.push([top, mid, bottom])
  }
  return fibers
}

/** Linha da nuca: do occipital até a base do pescoço. */
export const NAPE_LINE: V3[] = [[MID, 0.42, -0.43], [MID, 0.2, -0.44], [MID, 0.0, -0.4], [MID, -0.2, -0.34], [MID, -0.4, -0.28]]

/** Linha dos ombros (desce um pouco com `drop`). */
export function shoulderLine(drop: number): V3[] {
  const d = -0.08 * drop
  return [
    [-1.0, -0.66 + d, -0.17], [-0.78, -0.55 + d, -0.16], [-0.5, -0.46 + d * 0.7, -0.15],
    [MID, -0.4 + d * 0.3, -0.15],
    [0.45, -0.46 + d * 0.7, -0.15], [0.73, -0.55 + d, -0.16], [0.95, -0.66 + d, -0.17],
  ]
}

/* ── Ar pelas narinas (Fractal · HoloFace.tsx#breeze, generalizado) ────── */

export type Air = {x: number; y: number; vx: number; vy: number; life: number; max: number}

/**
 * Partículas de ar: na inspiração entram pela narina aberta, na expiração saem.
 * `which` escolhe as narinas (alternada) e `dir` o sentido.
 */
export function airflow(
  g: CanvasRenderingContext2D, at: At, list: Air[], dt: number, rate: number,
  dir: 1 | -1, which: 'left' | 'right' | 'both', c: RGB = PEARL,
) {
  const nost = which === 'both' ? [F.nostrilR, F.nostrilL] : which === 'right' ? [F.nostrilR] : [F.nostrilL]
  if (Math.random() < rate * dt) {
    const n = at(nost[Math.floor(Math.random() * nost.length)])
    const front = at([n[0] > at(F.lipMid)[0] ? 0.03 : -0.09, 0.19, 0.86])
    const spread = (Math.random() - 0.5) * 10
    if (dir > 0) {
      list.push({x: front[0] + spread, y: front[1] + 6 + spread * 0.4, vx: (n[0] - front[0] - spread) * 1.1, vy: (n[1] - front[1] - 6) * 1.1, life: 0, max: 0.9})
    } else {
      list.push({x: n[0], y: n[1] + 1, vx: (front[0] - n[0] + spread) * 0.9, vy: (front[1] - n[1] + 10 + spread * 0.3) * 0.9, life: 0, max: 1.1})
    }
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life += dt
    if (p.life >= p.max) { list.splice(i, 1); continue }
    p.x += p.vx * dt
    p.y += p.vy * dt
    const q = p.life / p.max
    const a = Math.sin(Math.PI * q)
    bloom(g, p.x, p.y, 5, c, 0.22 * a)
    g.fillStyle = rgba(c, 0.85 * a)
    g.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4)
  }
}
