import {clamp, follow, lerp, mix, rgba, type RGB} from '../holo/stage-canvas.ts'
import {GLASS_RIM, type Cam, type V3} from '../holo/holo.ts'
import type {HoloDraw} from '../holo/HoloCanvas.tsx'
import {beam, bloom, LILAC, MINT, copyCam, frame, glide, label, line3, PEARL, TAU} from '../holo/kit.ts'
import {airflow, F, teethArc, type Air} from './anatomy.ts'

/**
 * Cenas do rosto de frente: o zumbido suave (base: Bhramari do Fractal, HoloFace.tsx) e a
 * respiração alternada (base: Nadi Shodhana, NostrilTutorial.tsx), recoloridas em bronze.
 */

const FACE_FADE = {fadeTop: -0.65, fadeBottom: -1.55}
/** Vibração do zumbido: lilás claro. */
const HONEY: RGB = [206, 182, 255]

function wavyRing(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, lobes: number, depth: number, spin: number, squash = 1) {
  g.beginPath()
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * TAU
    const rr = r * (1 + depth * Math.sin(lobes * a + spin))
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr * squash
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y)
  }
  g.closePath()
}

/* ── Zumbido suave ──────────────────────────────────────────────────── */

export const FRONT_CAM: Cam = {yaw: 0.06, pitch: 0.03, dist: 6.9, target: [-0.03, 0.12, 0.1], fov: 0.42}

/** Onde a vibração se faz sentir, de baixo para cima: lábios, nariz, testa, alto da cabeça. */
const RESONANCE: V3[] = [[-0.025, 0.08, 0.57], [-0.03, 0.27, 0.62], [-0.03, 0.66, 0.5], [-0.03, 1.0, 0.0]]
const HEAD_C: V3 = [-0.03, 0.4, 0.0]

export function zumbido(): HoloDraw {
  const k = {hum: 0, points: [0, 0, 0, 0], rings: [] as {r: number}[], since: 0, band: 0, teeth: 0, throat: 0, air: [] as Air[], view: copyCam(FRONT_CAM)}
  return (g, s, t, dt, _step, rig, at) => {
    glide(k.view, FRONT_CAM, dt)
    frame(rig, k.view, t, 0.06)
    Object.assign(rig.look, FACE_FADE)
    const humming = s.mark === 'zumbido'
    k.hum = follow(k.hum, humming ? 1 : 0, humming ? 6 : 2.2, dt)
    k.teeth = follow(k.teeth, s.focus === 'dentes' || humming ? 1 : 0, 2, dt)
    k.throat = follow(k.throat, s.focus === 'dentes' ? 1 : 0, 1.6, dt)
    const progress = humming ? clamp(s.since / 5) : 1
    k.points = k.points.map((v, i) => follow(v, humming && progress > i * 0.2 ? 1 : 0, humming ? 4 : 0.7, dt))
    if (humming) {
      k.since += dt
      if (k.since > (s.reduced ? 1.1 : 0.6)) { k.since = 0; k.rings.push({r: 6}) }
      // A faixa da vibração sobe dos lábios ao alto da cabeça, sem parar.
      k.band = (k.band + dt * 0.5) % 1
    }
    rig.look.rim = mix(GLASS_RIM, HONEY, 0.55 * k.hum)
    Object.assign(rig.band, {on: 0.8 * k.hum, y: lerp(0.0, 1.05, k.band), width: 0.12, c: HONEY})
    rig.spots = RESONANCE.map((p, i) => ({p, r: 0.13, c: HONEY, a: 0.85 * k.points[i]}))
    // Garganta solta: só um brilho calmo, sem aperto.
    rig.spots[3] = k.throat > 0.02 ? {p: F.glottis, r: 0.16, c: MINT, a: 0.5 * k.throat} : rig.spots[3]

    g.globalCompositeOperation = 'lighter'
    const mouth = at(RESONANCE[0])
    const hc = at(HEAD_C)
    bloom(g, hc[0], hc[1], 150, HONEY, 0.05 * k.hum)
    for (let i = k.rings.length - 1; i >= 0; i--) {
      const ring = k.rings[i]
      ring.r += dt * 36
      const max = 160
      if (ring.r > max) { k.rings.splice(i, 1); continue }
      const life = 1 - ring.r / max
      wavyRing(g, mouth[0], mouth[1], ring.r, 7, 0.045, ring.r * 0.05 + t * 1.2, 1.05)
      g.strokeStyle = rgba(HONEY, 0.38 * life * Math.min(1, ring.r / 14))
      g.lineWidth = 1.1
      g.stroke()
      g.strokeStyle = rgba(HONEY, 0.06 * life)
      g.lineWidth = 6
      g.stroke()
    }
    RESONANCE.forEach((p, i) => {
      const v = k.points[i]
      if (v < 0.01) return
      const [x, y] = at(p)
      const jitter = humming && !s.reduced ? Math.sin(t * 31 + i * 2) * 0.7 : 0
      bloom(g, x + jitter, y, 18 + 6 * v, HONEY, 0.38 * v)
      bloom(g, x + jitter, y, 4, PEARL, 0.8 * v)
    })

    // Dentes afastados por dentro (vistos de frente através do vidro).
    if (k.teeth > 0.01) {
      const up = teethArc(true, 0.04).slice(9, 20), lo = teethArc(false, 0.04).slice(9, 20)
      beam(g, line3(at, up), MINT, 0.4, 0.42 * k.teeth)
      beam(g, line3(at, lo), MINT, 0.4, 0.42 * k.teeth)
    }
    airflow(g, at, k.air, dt, s.phase === 'inhale' && !s.natural ? 10 : 0, 1, 'both')
    g.globalCompositeOperation = 'source-over'

    // Lábios fechados, tremendo de leve com o zumbido.
    const lipsA = Math.max(k.hum, 0.35 * k.teeth)
    if (lipsA > 0.05) {
      const l = at(F.lipR), r = at(F.lipL)
      const lips = new Path2D()
      for (let i = 0; i <= 16; i++) {
        const q = i / 16
        const x = lerp(l[0], r[0], q)
        const y = lerp(l[1], r[1], q) + (s.reduced ? 0 : Math.sin(q * 14 + t * 38) * 0.6 * k.hum * Math.sin(q * Math.PI))
        if (i) lips.lineTo(x, y); else lips.moveTo(x, y)
      }
      g.globalCompositeOperation = 'lighter'
      beam(g, lips, HONEY, 0.5, 0.5 * lipsA)
      g.globalCompositeOperation = 'source-over'
    }
    const lo = at(teethArc(false, 0.04)[14])
    label(g, lo[0] + 10, lo[1] + 3, 'Dentes afastados', k.teeth * (1 - 0.5 * k.hum), 1, 14)
    const th = at(F.glottis)
    label(g, th[0], th[1], 'Garganta solta', k.throat, -1, 8)
    const top = at(RESONANCE[2])
    label(g, top[0] + 8, top[1], 'Vibração', k.points[2], 1, -10)
  }
}

/* ── Respiração alternada ───────────────────────────────────────────── */

export const NOSE_CAM: Cam = {yaw: 0.0, pitch: 0.02, dist: 5.2, target: [-0.03, 0.2, 0.2], fov: 0.42}

/** Canal de ar de cada narina, de fora para dentro até a garganta. */
function channel(side: 'left' | 'right'): V3[] {
  const n = side === 'right' ? F.nostrilR : F.nostrilL
  const sx = side === 'right' ? -1 : 1
  return [
    [n[0] + sx * 0.005, n[1] - 0.03, n[2] + 0.22],
    [n[0], n[1] - 0.005, n[2] + 0.02],
    [-0.03 + sx * 0.05, 0.29, 0.46],
    [-0.03 + sx * 0.035, 0.33, 0.3],
    [-0.03 + sx * 0.01, 0.26, 0.14],
    [-0.03, 0.08, 0.07],
    [-0.03, -0.18, 0.09],
  ]
}

function along(pts: V3[], u: number): V3 {
  const f = clamp(u) * (pts.length - 1)
  const i = Math.min(pts.length - 2, Math.floor(f))
  const k = f - i
  return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k), lerp(pts[i][2], pts[i + 1][2], k)]
}

export function alternada(): HoloDraw {
  const k = {left: 0, right: 0, closedL: 0, closedR: 0, air: [] as Air[], dots: [] as {u: number; side: 'left' | 'right'; dir: 1 | -1}[], spawn: 0, view: copyCam(NOSE_CAM)}
  const chans = {left: channel('left'), right: channel('right')}
  return (g, s, t, dt, _step, rig, at) => {
    glide(k.view, NOSE_CAM, dt)
    frame(rig, k.view, t, 0.04)
    Object.assign(rig.look, FACE_FADE)
    const rhythmic = !s.natural
    const open = rhythmic ? s.open : 'both'
    const inhale = s.phase === 'inhale'
    const flowing = s.phase === 'inhale' || s.phase === 'exhale'
    k.left = follow(k.left, open === 'left' || open === 'both' ? 1 : 0.12, 3, dt)
    k.right = follow(k.right, open === 'right' || open === 'both' ? 1 : 0.12, 3, dt)
    k.closedL = follow(k.closedL, rhythmic && open === 'right' ? 1 : 0, 4, dt)
    k.closedR = follow(k.closedR, rhythmic && open === 'left' ? 1 : 0, 4, dt)
    rig.spots = [
      {p: F.nostrilL, r: 0.07, c: MINT, a: 0.7 * k.left * (rhythmic ? 1 : 0.5)},
      {p: F.nostrilR, r: 0.07, c: MINT, a: 0.7 * k.right * (rhythmic ? 1 : 0.5)},
    ]

    g.globalCompositeOperation = 'lighter'
    for (const side of ['left', 'right'] as const) {
      const v = side === 'left' ? k.left : k.right
      beam(g, line3(at, chans[side]), side === 'left' ? MINT : LILAC, 0.9, 0.12 + 0.4 * v)
    }
    // Contas de luz pelo canal aberto: entram ao inspirar, saem ao soltar.
    if (flowing) k.spawn += dt * (s.reduced ? 2 : 5)
    while (k.spawn >= 1) {
      k.spawn -= 1
      const sides: ('left' | 'right')[] = open === 'both' ? ['left', 'right'] : [open as 'left' | 'right']
      for (const side of sides) k.dots.push({u: inhale ? 0 : 1, side, dir: inhale ? 1 : -1})
    }
    for (let i = k.dots.length - 1; i >= 0; i--) {
      const d = k.dots[i]
      d.u += d.dir * dt * 0.32
      if (d.u < 0 || d.u > 1) { k.dots.splice(i, 1); continue }
      const p = at(along(chans[d.side], d.u))
      const a = Math.sin(Math.PI * d.u)
      bloom(g, p[0], p[1], 7, PEARL, 0.4 * a)
      bloom(g, p[0], p[1], 2, PEARL, 0.9 * a)
    }
    if (flowing) airflow(g, at, k.air, dt, rhythmic ? 8 : 5, inhale ? 1 : -1, open as 'left' | 'right' | 'both')

    // A narina fechada: o toque leve do dedo, um disco suave por cima.
    for (const [side, v] of [['left', k.closedL], ['right', k.closedR]] as const) {
      if (v < 0.02) continue
      const n = at(side === 'left' ? F.nostrilL : F.nostrilR)
      const x = n[0] + (side === 'left' ? 7 : -7)
      bloom(g, x, n[1], 14, LILAC, 0.3 * v)
      g.strokeStyle = rgba(MINT, 0.55 * v)
      g.lineWidth = 0.8
      g.beginPath(); g.ellipse(x, n[1] - 1, 6.5, 8, 0, 0, TAU); g.stroke()
    }
    g.globalCompositeOperation = 'source-over'

    const nl = at(F.nostrilL), nr = at(F.nostrilR)
    const word = inhale ? 'entra' : 'sai'
    if (rhythmic) {
      label(g, nl[0] + 6, nl[1], open === 'left' ? `Esquerda · ${word}` : 'Esquerda · fechada', 0.9, 1, open === 'left' ? 16 : -16)
      label(g, nr[0] - 6, nr[1], open === 'right' ? `Direita · ${word}` : 'Direita · fechada', 0.9, -1, open === 'right' ? 16 : -16)
    } else {
      label(g, nl[0] + 6, nl[1], 'Narina esquerda', 0.6, 1, 16)
      label(g, nr[0] - 6, nr[1], 'Narina direita', 0.6, -1, 16)
    }
  }
}
