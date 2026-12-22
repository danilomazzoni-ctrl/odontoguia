import {follow, lerp, mix, rgba} from '../holo/stage-canvas.ts'
import type {Cam, V3} from '../holo/holo.ts'
import type {HoloDraw} from '../holo/HoloCanvas.tsx'
import {AMBER, beam, bloom, BRONZE, CHAMPAGNE, copyCam, frame, glide, label, line3, PEARL, TAU} from '../holo/kit.ts'
import {airflow, F, masseterFibers, NAPE_LINE, shoulderLine, teethArc, teethTicks, temporalFibers, tongueCurve, type Air} from './anatomy.ts'

/**
 * Soltar a Mandíbula (base: Body Scan do Fractal). A cabeça de vidro em três quartos, vista
 * pela direita, e a luz percorre a boca por dentro, como num raio-X didático:
 *
 * - lábios: a linha dos lábios acende, encostados de leve;
 * - dentes: as duas arcadas aparecem por dentro do vidro e a de baixo se afasta (lábios
 *   continuam juntos por fora, dentes separados por dentro);
 * - língua: a língua em corte sobe e a ponta repousa no céu da boca, atrás dos dentes;
 * - masseter e têmporas: as fibras do músculo acendem e, a cada expiração, ondas de luz
 *   saem do ponto de aperto e se desfazem;
 * - nuca e ombros: a câmera se afasta, a luz desce pela nuca e a linha dos ombros cai.
 */

const CAM_FACE: Cam = {yaw: -0.72, pitch: 0.04, dist: 6.4, target: [0.02, 0.22, 0.12], fov: 0.42}
const CAM_MOUTH: Cam = {yaw: -0.62, pitch: -0.02, dist: 3.9, target: [0.12, 0.12, 0.3], fov: 0.42}
const CAM_SIDE: Cam = {yaw: -1.02, pitch: 0.03, dist: 5.0, target: [-0.1, 0.24, 0.22], fov: 0.42}
const CAM_SHOULDERS: Cam = {yaw: -0.62, pitch: 0.06, dist: 9.6, target: [-0.04, -0.2, 0.0], fov: 0.42}

const camFor = (focus: string): Cam =>
  focus === 'dentes' || focus === 'lingua' || focus === 'labios' ? CAM_MOUTH
    : focus === 'masseter' || focus === 'temporas' ? CAM_SIDE
      : focus === 'ombros' ? CAM_SHOULDERS
        : CAM_FACE

type Ripple = {r: number; x: number; y: number}

export const MANDIBULA_CAM = CAM_FACE

export function mandibula(): HoloDraw {
  const k = {
    lips: 0, teeth: 0, tongue: 0, mass: 0, temp: 0, shoulders: 0, summary: 0, scan: 0,
    gap: 0, lift: 0, flow: 0,
    ripples: [] as Ripple[], air: [] as Air[], wasExhale: false, view: copyCam(CAM_FACE),
  }
  return (g, s, t, dt, _step, rig, at) => {
    const focus = s.focus || 'rosto'
    const last = s.segment >= 7
    // Câmera: troca de enquadramento lenta entre as etapas, sempre balançando de leve.
    glide(k.view, camFor(focus), dt, 1.5)
    frame(rig, k.view, t, 0.035)

    const on = (cond: boolean, v: number, up = 1.6, down = 1.1) => follow(v, cond ? 1 : 0, cond ? up : down, dt)
    k.lips = on(focus === 'labios' || last, k.lips)
    k.teeth = on(focus === 'dentes' || last, k.teeth)
    k.tongue = on(focus === 'lingua' || last, k.tongue)
    k.mass = on(focus === 'masseter', k.mass)
    k.temp = on(focus === 'temporas', k.temp)
    k.shoulders = on(focus === 'ombros', k.shoulders)
    k.summary = on(last, k.summary)
    k.scan = on(focus === 'rosto' && s.segment === 0, k.scan)
    // Os dentes se afastam a partir da etapa "Dentes" e ficam afastados até o fim.
    k.gap = follow(k.gap, s.segment >= 2 ? 1 : 0, 0.9, dt)
    k.lift = follow(k.lift, s.segment >= 3 ? 1 : 0, 0.8, dt)
    const exhale = s.phase === 'exhale'
    const inhale = s.phase === 'inhale'

    // Vidro: contorno em pérola; mais quente quando um músculo está em foco.
    rig.look.rim = mix([226, 208, 186], [236, 196, 150], 0.4 * Math.max(k.mass, k.temp))
    Object.assign(rig.look, {fadeTop: 2, fadeBottom: lerp(-1.4, -0.95, k.shoulders), rimK: 1.4})
    if (k.shoulders > 0.02) Object.assign(rig.look, {fadeBottom: -1.6})
    // Faixa de varredura na chegada: desce do alto da cabeça ao queixo.
    const scanY = 1.05 - ((t * 0.16) % 1.35)
    Object.assign(rig.band, {on: 0.7 * k.scan, y: scanY, width: 0.1, c: CHAMPAGNE})
    const breath = s.breath
    rig.spots = [
      {p: F.massR, r: 0.16, c: AMBER, a: k.mass * (0.35 + 0.45 * (exhale ? 1 - s.phaseProgress : breath))},
      {p: F.massL, r: 0.16, c: AMBER, a: k.mass * 0.4},
      {p: F.tempR, r: 0.17, c: AMBER, a: k.temp * (0.35 + 0.45 * (exhale ? 1 - s.phaseProgress : breath))},
      {p: F.nape, r: 0.22, c: CHAMPAGNE, a: k.shoulders * 0.6},
    ]

    g.globalCompositeOperation = 'lighter'

    // Lábios: linha de luz, encostados de leve.
    if (k.lips > 0.01) {
      const lips = line3(at, [F.lipR, [-0.05, 0.074, 0.556], F.lipMid, [0.005, 0.074, 0.552], F.lipL])
      beam(g, lips, CHAMPAGNE, 0.55, 0.75 * k.lips)
      const m = at(F.lipMid)
      bloom(g, m[0], m[1], 16, PEARL, 0.18 * k.lips)
    }

    // Arcadas por dentro do vidro.
    if (k.teeth > 0.01) {
      const gap = 0.045 * k.gap
      const upper = line3(at, teethArc(true, gap))
      const lower = line3(at, teethArc(false, gap))
      beam(g, upper, PEARL, 0.45, 0.55 * k.teeth)
      beam(g, lower, PEARL, 0.45, 0.55 * k.teeth)
      g.strokeStyle = rgba(PEARL, 0.28 * k.teeth)
      g.lineWidth = 0.6
      for (const upperRow of [true, false]) {
        for (const [a3, b3] of teethTicks(upperRow, gap)) {
          const a = at(a3), b = at(b3)
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke()
        }
      }
      // O espaço entre os dentes: uma faixa de ar que respira.
      const front = teethArc(true, gap, 28)
      const fl = teethArc(false, gap, 28)
      const glowA = 0.18 + 0.12 * Math.sin(t * 1.4)
      for (let i = 4; i <= 24; i += 4) {
        const a = at(front[i]), b = at(fl[i])
        bloom(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 6 + 6 * k.gap, CHAMPAGNE, glowA * k.teeth * k.gap)
      }
    }

    // Língua em corte, com a ponta no céu da boca.
    if (k.tongue > 0.01) {
      const curve = tongueCurve(k.lift)
      beam(g, line3(at, curve), BRONZE, 1.1, 0.6 * k.tongue)
      const tip = at(curve[curve.length - 1])
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2)
      bloom(g, tip[0], tip[1], 9 + 4 * pulse, CHAMPAGNE, 0.55 * k.tongue * k.lift)
      bloom(g, tip[0], tip[1], 2.5, PEARL, 0.9 * k.tongue * k.lift)
    }

    // Masseter e temporal: fibras que acendem e, na expiração, ondas que se desfazem.
    const fiberSets: [number, V3[][], V3][] = [
      [k.mass, masseterFibers(-1), F.massR],
      [k.temp, temporalFibers(-1), F.tempR],
    ]
    k.flow = (k.flow + dt * (exhale ? 0.5 : 0.18)) % 1
    for (const [v, fibers, center] of fiberSets) {
      if (v < 0.01) continue
      // Tensão (âmbar) na inspiração, alívio (champagne) ao soltar o ar.
      const c = mix(AMBER, CHAMPAGNE, exhale ? s.phaseProgress : 1 - breath)
      fibers.forEach((f, i) => {
        const path = line3(at, f)
        beam(g, path, c, 0.4, (0.35 + 0.25 * Math.sin(t * 1.3 + i)) * v)
        // Um ponto de luz desce por cada fibra, mais rápido ao soltar o ar.
        const u = (k.flow + i * 0.17) % 1
        const a3 = f[0], b3 = f[2], m3 = f[1]
        const p3: V3 = u < 0.5
          ? [lerp(a3[0], m3[0], u * 2), lerp(a3[1], m3[1], u * 2), lerp(a3[2], m3[2], u * 2)]
          : [lerp(m3[0], b3[0], u * 2 - 1), lerp(m3[1], b3[1], u * 2 - 1), lerp(m3[2], b3[2], u * 2 - 1)]
        const p = at(p3)
        bloom(g, p[0], p[1], 4, PEARL, 0.5 * v * Math.sin(Math.PI * u))
      })
      const cp = at(center)
      if (exhale && !k.wasExhale) k.ripples.push({r: 4, x: cp[0], y: cp[1]})
      bloom(g, cp[0], cp[1], 22, c, 0.22 * v)
    }
    k.wasExhale = exhale
    for (let i = k.ripples.length - 1; i >= 0; i--) {
      const r = k.ripples[i]
      r.r += dt * 14
      const life = 1 - r.r / 46
      if (life <= 0) { k.ripples.splice(i, 1); continue }
      g.strokeStyle = rgba(CHAMPAGNE, 0.45 * life * Math.max(k.mass, k.temp))
      g.lineWidth = 0.7
      g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 1.25, -0.25, 0, TAU); g.stroke()
    }

    // Nuca e ombros: a luz desce pela nuca e os ombros caem na expiração.
    if (k.shoulders > 0.01) {
      beam(g, line3(at, NAPE_LINE), CHAMPAGNE, 0.7, 0.55 * k.shoulders)
      const drop = exhale ? s.phaseProgress : inhale ? 1 - s.phaseProgress : 0.5
      beam(g, line3(at, shoulderLine(drop)), BRONZE, 0.9, 0.7 * k.shoulders)
      const u = (t * 0.25) % 1
      const pts = NAPE_LINE
      const idx = Math.min(pts.length - 2, Math.floor(u * (pts.length - 1)))
      const f = u * (pts.length - 1) - idx
      const p = at([lerp(pts[idx][0], pts[idx + 1][0], f), lerp(pts[idx][1], pts[idx + 1][1], f), lerp(pts[idx][2], pts[idx + 1][2], f)])
      bloom(g, p[0], p[1], 10, PEARL, 0.4 * k.shoulders)
      for (const sx of [0, 6]) {
        const q = at(shoulderLine(drop)[sx])
        bloom(g, q[0], q[1], 14, BRONZE, 0.25 * k.shoulders)
      }
    }

    // Ar pelo nariz nas etapas ritmadas.
    const rhythmic = !s.natural && (inhale || exhale)
    airflow(g, at, k.air, dt, rhythmic ? 9 : 0, inhale ? 1 : -1, 'both')

    // Rótulos pedagógicos.
    const lip = at(F.lipMid)
    label(g, lip[0], lip[1], 'Lábios juntos', k.lips * (1 - 0.6 * k.summary), 1, -14)
    const teethFront = at(teethArc(false, 0.045 * k.gap)[14])
    label(g, teethFront[0], teethFront[1] + 2, 'Espaço entre os dentes', k.teeth * (1 - 0.5 * k.summary), -1, 30)
    const tip = at(tongueCurve(k.lift)[4])
    label(g, tip[0], tip[1], 'Língua no céu da boca', k.tongue * (1 - 0.4 * k.summary), -1, -26)
    const ms = at(F.massR)
    label(g, ms[0], ms[1], 'Masseter', k.mass, -1, 10)
    const tm = at(F.tempR)
    label(g, tm[0], tm[1], 'Têmporas', k.temp, -1, -10)
    const sh = at(shoulderLine(0.5)[1])
    label(g, sh[0], sh[1], 'Ombros descem', k.shoulders, -1, 22)
    const np = at(F.nape)
    label(g, np[0], np[1], 'Nuca longa', k.shoulders, 1, -20)

    g.globalCompositeOperation = 'source-over'
  }
}
