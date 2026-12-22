import {clamp, H, mix, rgba, W, type RGB} from './stage-canvas.ts'
import {add3, type Cam, type Projected, type Rig, type V3} from './holo.ts'

/**
 * Peças de desenho das cenas de luz, reaproveitadas do Fractal (scene-kit.tsx e HoloBody.tsx):
 * neon em camadas (beam), brilho pronto (bloom), névoa (haze), linhas 3D projetadas e a câmera
 * que balança. Paleta verde-menta e lilás.
 */

export const TAU = Math.PI * 2

export const WHITE: RGB = [255, 255, 255]
/*
 * Paleta luminosa das cenas (verde e lilás sobre noite azulada):
 * MINT é o feixe principal (alívio, ar que entra), LILAC o secundário (estrutura, ritmo),
 * ROSE marca o aperto que se desfaz em MINT, AQUA o fluxo de ar e PEARL o miolo das luzes.
 */
/** Verde-menta vivo (#6CE8BA). */
export const MINT: RGB = [108, 232, 186]
/** Lilás luminoso (#B9A0FF). */
export const LILAC: RGB = [185, 160, 255]
/** Rosa suave, para o "aperto" antes de soltar (#FF9EC7). */
export const ROSE: RGB = [255, 158, 199]
/** Água-clara, para o ar passando (#86DBFA). */
export const AQUA: RGB = [134, 219, 250]
/** Pérola fria, para o miolo dos feixes e as legendas. */
export const PEARL: RGB = [242, 248, 255]
/** Cinza-lavanda das linhas-guia. */
export const ASH: RGB = [188, 190, 220]

export type At = (p: V3) => Projected

/** Neon de verdade: halo largo, halo médio, corpo colorido e miolo quase branco. Usar com 'lighter'. */
export function beam(g: CanvasRenderingContext2D, path: Path2D, c: RGB, w: number, a: number) {
  if (a <= 0.004) return
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = rgba(c, a * 0.1)
  g.lineWidth = w * 10
  g.stroke(path)
  g.strokeStyle = rgba(c, a * 0.28)
  g.lineWidth = w * 4
  g.stroke(path)
  g.strokeStyle = rgba(c, a * 0.9)
  g.lineWidth = w * 1.5
  g.stroke(path)
  g.strokeStyle = rgba(mix(c, WHITE, 0.8), a)
  g.lineWidth = w * 0.6
  g.stroke(path)
}

const blooms = new Map<string, HTMLCanvasElement>()

/** Brilho macio e barato (uma imagem pronta), para somar luz com 'lighter'. */
export function bloom(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  if (r <= 0.5 || a <= 0.004) return
  const key = c.join(',')
  let sprite = blooms.get(key)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 128
    const sg = sprite.getContext('2d')!
    const gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, rgba(c, 1))
    gr.addColorStop(0.28, rgba(c, 0.42))
    gr.addColorStop(0.62, rgba(c, 0.12))
    gr.addColorStop(1, rgba(c, 0))
    sg.fillStyle = gr
    sg.fillRect(0, 0, 128, 128)
    blooms.set(key, sprite)
  }
  const before = g.globalAlpha
  g.globalAlpha = before * Math.min(1, a)
  g.drawImage(sprite, x - r, y - r, r * 2, r * 2)
  g.globalAlpha = before
}

/** Brilho achatado, para névoas. */
export function haze(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, c: RGB, a: number) {
  if (a <= 0.004) return
  g.save()
  g.translate(x, y)
  g.scale(1, ry / rx)
  bloom(g, 0, 0, rx, c, a)
  g.restore()
}

export function line3(at: At, pts: readonly V3[], closed = false) {
  const p = new Path2D()
  pts.forEach((q, i) => { const [x, y] = at(q); if (i) p.lineTo(x, y); else p.moveTo(x, y) })
  if (closed) p.closePath()
  return p
}

/** Divide um anel em frente e fundo pela profundidade: o fundo fica mais apagado, como atrás do vidro. */
export function ringParts(at: At, pts: readonly V3[]) {
  const proj = pts.map(at)
  const mid = proj.reduce((a, p) => a + p[2], 0) / proj.length
  const front = new Path2D(), back = new Path2D()
  for (let i = 1; i < proj.length; i++) {
    const a = proj[i - 1], b = proj[i]
    const path = (a[2] + b[2]) / 2 <= mid ? front : back
    path.moveTo(a[0], a[1])
    path.lineTo(b[0], b[1])
  }
  return {front, back}
}

/** Círculo 3D num plano: horizontal (normal y), de frente (normal z) ou de lado (normal x). */
export function circle3(c: V3, r: number, plane: 'y' | 'z' | 'x' = 'y', n = 48): V3[] {
  const out: V3[] = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU
    const u = Math.cos(a) * r, v = Math.sin(a) * r
    out.push(plane === 'y' ? [c[0] + u, c[1], c[2] + v] : plane === 'z' ? [c[0] + u, c[1] + v, c[2]] : [c[0], c[1] + v, c[2] + u])
  }
  return out
}

export type Mote = {x: number; y: number; vx: number; vy: number; life: number; max: number; c: RGB; r: number}

export function moveMotes(g: CanvasRenderingContext2D, list: Mote[], dt: number, drag = 1.2) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life += dt
    if (p.life >= p.max) { list.splice(i, 1); continue }
    p.vx *= Math.exp(-drag * dt)
    p.vy *= Math.exp(-drag * dt)
    p.x += p.vx * dt
    p.y += p.vy * dt
    const q = p.life / p.max
    const a = (1 - q) * Math.min(1, p.life / 0.12)
    bloom(g, p.x, p.y, p.r * 3, p.c, 0.32 * a)
    g.fillStyle = rgba(mix(p.c, WHITE, 0.6), 0.9 * a)
    g.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5)
  }
}

/** Direção na tela de um deslocamento 3D a partir de um ponto (normalizada). */
export function screenDir(at: At, p: V3, d: V3): [number, number] {
  const a = at(p), b = at(add3(p, d))
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
}

/** Câmera que balança de leve: o corpo nunca fica parado como um desenho. */
export function sway(rig: Rig, base: Cam, t: number, amount = 0.05) {
  rig.cam.yaw = base.yaw + amount * Math.sin(t * 0.17)
  rig.cam.pitch = base.pitch + amount * 0.3 * Math.sin(t * 0.11 + 1)
}

/** Aproxima uma câmera de outra de forma suave (troca de enquadramento entre etapas). */
export function glide(cam: Cam, target: Cam, dt: number, rate = 1.4) {
  const k = 1 - Math.exp(-rate * dt)
  cam.yaw += (target.yaw - cam.yaw) * k
  cam.pitch += (target.pitch - cam.pitch) * k
  cam.dist += (target.dist - cam.dist) * k
  cam.fov += (target.fov - cam.fov) * k
  const tg = cam.target as unknown as number[]
  for (let i = 0; i < 3; i++) tg[i] += (target.target[i] - tg[i]) * k
}

/** Copia o enquadramento para o rig e aplica o balanço leve. */
export function frame(rig: Rig, view: Cam, t: number, amount = 0.04) {
  rig.cam.dist = view.dist
  rig.cam.fov = view.fov
  const tg = rig.cam.target as unknown as number[]
  for (let i = 0; i < 3; i++) tg[i] = view.target[i]
  sway(rig, view, t, amount)
}

export const copyCam = (c: Cam): Cam => ({...c, target: [...c.target] as unknown as Cam['target']})

/**
 * Rótulo pedagógico: ponto no corpo, fio fino até a legenda, texto em caixa-alta espaçada.
 * side: -1 legenda à esquerda, 1 à direita.
 */
export function label(g: CanvasRenderingContext2D, x: number, y: number, text: string, a: number, side: -1 | 1 = 1, lift = -18) {
  if (a <= 0.01) return
  g.save()
  g.globalCompositeOperation = 'source-over'
  g.font = '500 7.2px Inter, system-ui, sans-serif'
  ;(g as CanvasRenderingContext2D & {letterSpacing?: string}).letterSpacing = '1.1px'
  const upper = text.toUpperCase()
  const w = g.measureText(upper).width
  const ey = Math.min(H - 8, Math.max(8, y + lift))
  // O texto nunca sai do quadro: o cotovelo do fio se ajusta à borda.
  let ex = x + side * 34
  if (side < 0 && ex - 4 - w < 6) ex = 6 + w + 4
  if (side > 0 && ex + 4 + w > W - 6) ex = W - 6 - w - 4
  const tx = ex + side * 4
  g.strokeStyle = rgba(ASH, 0.55 * a)
  g.lineWidth = 0.6
  g.beginPath()
  g.moveTo(x + side * 3, y - 2)
  g.lineTo(ex - side * 6, ey)
  g.lineTo(ex, ey)
  g.stroke()
  g.textBaseline = 'middle'
  g.textAlign = side > 0 ? 'left' : 'right'
  g.fillStyle = rgba(PEARL, 0.82 * clamp(a))
  g.fillText(upper, tx, ey)
  g.restore()
}

/** Texto discreto em serifa, como as legendas das cenas do Fractal. */
export function caption(g: CanvasRenderingContext2D, text: string, x: number, y: number, a: number, c: RGB = PEARL, size = 11, italic = false) {
  if (a <= 0.01) return
  g.font = `${italic ? 'italic ' : ''}${size}px "Cormorant Garamond", Georgia, serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = rgba(c, clamp(a))
  g.fillText(text, x, y)
  g.textAlign = 'start'
}
