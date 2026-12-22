import {follow, lerp, mix, rgba} from '../holo/stage-canvas.ts'
import {BODY, NOSE_ROUTE, route3, torsoRing, type Cam, type V3} from '../holo/holo.ts'
import type {HoloDraw} from '../holo/HoloCanvas.tsx'
import {AMBER, beam, bloom, BRONZE, CHAMPAGNE, copyCam, frame, glide, haze, label, line3, PEARL, ringParts} from '../holo/kit.ts'
import {F, shoulderLine, teethArc} from './anatomy.ts'

/**
 * Cenas do corpo de vidro inteiro (cabeça e tronco):
 *
 * - Ansiedade Pré-Consulta (base: Sama Vritti e a cena Dirga do Fractal): a luz enche o tronco
 *   de baixo para cima em 4 tempos e esvazia em 4; o ar corre pelo nariz e quatro contas
 *   marcam a contagem.
 * - Antes de Dormir (base: Yoga Nidra / NSDR): uma faixa de luz desce devagar pelo corpo,
 *   parando em cada região (testa, mandíbula, garganta, ombros, peito, barriga, base).
 */

const NOSE_AIR = route3(NOSE_ROUTE)

/* ── Ansiedade Pré-Consulta ──────────────────────────────────────────── */

export const BODY_CAM: Cam = {yaw: -0.46, pitch: 0.05, dist: 12.4, target: [0.0, -1.5, 0.05], fov: 0.42}

export function ritmo(): HoloDraw {
  const k = {fill: 0, shoulders: 0, belly: 0, chest: 0, dots: [] as {u: number; dir: 1 | -1}[], spawn: 0, view: copyCam(BODY_CAM), count: [0, 0, 0, 0]}
  return (g, s, t, dt, _step, rig, at) => {
    glide(k.view, BODY_CAM, dt)
    frame(rig, k.view, t, 0.04)
    const rhythmic = !s.natural
    const b = s.breath
    k.fill = follow(k.fill, rhythmic ? 1 : 0.45, 1.5, dt)
    k.shoulders = follow(k.shoulders, s.focus === 'ombros' ? 1 : 0, 1.5, dt)
    k.belly = follow(k.belly, s.focus === 'abdomen' ? 1 : 0, 1.5, dt)
    k.chest = follow(k.chest, s.focus === 'peito' && rhythmic ? 1 : 0, 1.5, dt)
    rig.pose.belly = 0.95 * b
    rig.pose.ribs = 0.65 * b
    rig.pose.chest = 0.35 * b
    Object.assign(rig.fill, {on: 0.85 * k.fill, level: lerp(-3.95, -0.7, b), bottom: -4.05, top: -0.6, lo: BRONZE, hi: PEARL, wave: s.reduced ? 0 : 0.02})
    rig.spots = [
      {p: BODY.navel, r: 0.45, c: CHAMPAGNE, a: 0.5 * k.belly * (0.5 + 0.5 * b)},
      {p: [-0.85, -0.58, -0.16], r: 0.3, c: CHAMPAGNE, a: 0.45 * k.shoulders},
      {p: [0.8, -0.58, -0.16], r: 0.3, c: CHAMPAGNE, a: 0.45 * k.shoulders},
    ]

    g.globalCompositeOperation = 'lighter'
    // A superfície da luz: um anel que sobe e desce com o ar.
    const ring = torsoRing(lerp(-3.95, -0.7, b), rig.pose, 1.01, 56)
    const parts = ringParts(at, ring)
    beam(g, parts.front, PEARL, 0.7, 0.55 * k.fill)
    g.strokeStyle = rgba(PEARL, 0.12 * k.fill)
    g.lineWidth = 0.7
    g.stroke(parts.back)

    // O caminho do ar pelo nariz, com contas que entram e saem.
    const path: V3[] = []
    for (let i = 0; i <= 40; i++) path.push(NOSE_AIR.at(i / 40))
    beam(g, line3(at, path), CHAMPAGNE, 0.6, 0.18)
    const flowing = s.phase === 'inhale' || s.phase === 'exhale'
    if (flowing) k.spawn += dt * (s.reduced ? 2 : 4)
    while (k.spawn >= 1) { k.spawn -= 1; k.dots.push({u: s.phase === 'inhale' ? 0 : 1, dir: s.phase === 'inhale' ? 1 : -1}) }
    for (let i = k.dots.length - 1; i >= 0; i--) {
      const d = k.dots[i]
      d.u += d.dir * dt * 0.3
      if (d.u < 0 || d.u > 1) { k.dots.splice(i, 1); continue }
      const p = at(NOSE_AIR.at(d.u))
      bloom(g, p[0], p[1], 6, PEARL, 0.45 * Math.sin(Math.PI * d.u))
    }

    // Ombros que descem na expiração.
    if (k.shoulders > 0.02) {
      const drop = s.phase === 'exhale' ? s.phaseProgress : s.phase === 'inhale' ? 1 - s.phaseProgress : 0.5
      beam(g, line3(at, shoulderLine(drop)), BRONZE, 0.9, 0.6 * k.shoulders)
    }
    g.globalCompositeOperation = 'source-over'

    // Contagem: quatro contas que acendem a cada tempo.
    if (rhythmic && Number.isFinite(s.seconds)) {
      const beat = Math.min(3, Math.floor(s.phaseProgress * s.seconds))
      for (let i = 0; i < 4; i++) {
        k.count[i] = follow(k.count[i], i <= beat ? 1 : 0.15, 8, dt)
        const x = 246, y = s.phase === 'inhale' ? 214 - i * 24 : 142 + i * 24
        g.globalCompositeOperation = 'lighter'
        bloom(g, x, y, 10, s.phase === 'inhale' ? CHAMPAGNE : BRONZE, 0.5 * k.count[i])
        g.globalCompositeOperation = 'source-over'
        g.fillStyle = rgba(PEARL, 0.35 + 0.6 * k.count[i])
        g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill()
        g.font = '500 7px Inter, system-ui, sans-serif'
        g.textAlign = 'left'
        g.textBaseline = 'middle'
        g.fillStyle = rgba(PEARL, 0.25 + 0.5 * k.count[i])
        g.fillText(String(i + 1), x + 7, y)
      }
    }
    const nav = at(BODY.navel)
    label(g, nav[0], nav[1], 'Barriga solta', k.belly, 1, 14)
    const sh = at([-0.8, -0.58, -0.16])
    label(g, sh[0], sh[1], 'Ombros descem', k.shoulders, -1, -16)
  }
}

/* ── Antes de Dormir ─────────────────────────────────────────────────── */

export const SLEEP_CAM: Cam = {yaw: -0.36, pitch: 0.07, dist: 12.9, target: [0.0, -1.55, 0.0], fov: 0.42}
const FACE_CLOSE: Cam = {yaw: -0.5, pitch: 0.04, dist: 7.2, target: [-0.04, 0.15, 0.1], fov: 0.42}

/** Altura (y) e ponto de cada região do corpo, de cima para baixo. */
const REGIONS: Record<string, {y: number; p: V3; text: string}> = {
  testa: {y: 0.62, p: F.forehead, text: 'Testa lisa'},
  dentes: {y: 0.08, p: F.tmjR, text: 'Dentes afastados'},
  garganta: {y: -0.3, p: F.glottis, text: 'Garganta solta'},
  ombros: {y: -0.58, p: [-0.85, -0.58, -0.16], text: 'Ombros pesados'},
  peito: {y: -1.45, p: BODY.heart, text: 'Peito tranquilo'},
  abdomen: {y: -2.75, p: BODY.navel, text: 'Barriga solta'},
  base: {y: -3.7, p: BODY.base, text: 'Quadris e pernas pesados'},
}

export function sono(): HoloDraw {
  const k = {bandY: 1.0, on: 0, region: 0, fill: 0, teeth: 0, sweep: 0, motes: [] as {x: number; y: number; vy: number; life: number}[], view: copyCam(SLEEP_CAM)}
  return (g, s, t, dt, _step, rig, at) => {
    const focus = s.focus || 'corpo'
    const region = REGIONS[focus]
    const close = focus === 'testa' || focus === 'dentes'
    glide(k.view, close ? FACE_CLOSE : SLEEP_CAM, dt, 0.6)
    frame(rig, k.view, t, 0.03)
    // Vidro mais escuro e quieto: é noite.
    Object.assign(rig.look, {rimK: 1.05, baseK: 0.8, alpha: 0.9, fadeTop: 2, fadeBottom: -6})
    const b = s.breath
    rig.pose.belly = 0.6 * b
    rig.pose.ribs = 0.35 * b
    rig.pose.chest = 0.15 * b
    // A faixa desce até a região da etapa e fica ali; no corpo inteiro, varre devagar.
    if (focus === 'corpo') k.sweep = (k.sweep + dt * 0.045) % 1
    const targetY = region ? region.y : lerp(1.0, -4.0, k.sweep)
    k.bandY = region ? follow(k.bandY, targetY, 0.5, dt) : targetY
    k.on = follow(k.on, 1, 0.8, dt)
    k.region = follow(k.region, region ? 1 : 0, 0.9, dt)
    k.fill = follow(k.fill, focus === 'peito' && !s.natural ? 1 : 0.2, 0.8, dt)
    k.teeth = follow(k.teeth, focus === 'dentes' ? 1 : 0, 1.2, dt)
    Object.assign(rig.band, {on: 0.55 * k.on, y: k.bandY, width: region ? 0.22 : 0.3, c: CHAMPAGNE})
    Object.assign(rig.fill, {on: 0.55 * k.fill, level: lerp(-3.95, -0.8, b), bottom: -4.05, top: -0.6, lo: BRONZE, hi: CHAMPAGNE, wave: 0.015})
    rig.spots = region
      ? [{p: region.p, r: focus === 'abdomen' || focus === 'peito' ? 0.45 : 0.18, c: CHAMPAGNE, a: 0.55 * k.region * (0.6 + 0.4 * (1 - b))}]
      : []
    if (focus === 'dentes') rig.spots.push({p: F.tmjL, r: 0.18, c: CHAMPAGNE, a: 0.5 * k.region})
    if (focus === 'ombros') rig.spots.push({p: [0.8, -0.58, -0.16], r: 0.18, c: CHAMPAGNE, a: 0.55 * k.region})

    g.globalCompositeOperation = 'lighter'
    // Poeira de luz que desce devagar, como quem adormece.
    if (!s.reduced && Math.random() < dt * 2.2) k.motes.push({x: 60 + Math.random() * 180, y: 20 + Math.random() * 60, vy: 4 + Math.random() * 5, life: 0})
    for (let i = k.motes.length - 1; i >= 0; i--) {
      const m = k.motes[i]
      m.life += dt
      m.y += m.vy * dt
      if (m.life > 9) { k.motes.splice(i, 1); continue }
      const a = Math.sin((Math.PI * m.life) / 9)
      bloom(g, m.x, m.y, 4, CHAMPAGNE, 0.18 * a)
    }
    if (k.teeth > 0.02) {
      beam(g, line3(at, teethArc(true, 0.045)), PEARL, 0.45, 0.45 * k.teeth)
      beam(g, line3(at, teethArc(false, 0.045)), PEARL, 0.45, 0.45 * k.teeth)
    }
    if (focus === 'ombros') beam(g, line3(at, shoulderLine(s.phase === 'exhale' ? s.phaseProgress : 0.6)), BRONZE, 0.8, 0.45 * k.region)
    // Halo grande e quente atrás do corpo, que respira.
    const c = at([-0.03, -1.6, -0.2])
    haze(g, c[0], c[1], 120, 150, mix(BRONZE, AMBER, 0.2), 0.05 + 0.04 * b)
    g.globalCompositeOperation = 'source-over'
    if (region) {
      const p = at(region.p)
      label(g, p[0], p[1], region.text, k.region, focus === 'ombros' ? -1 : 1, -14)
    }
  }
}
