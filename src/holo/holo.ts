import {H, W, type RGB} from './stage-canvas.ts'

/**
 * Reaproveitado do Fractal (Fractal-Apk · src/features/praticas/holo.ts).
 * Corpo de vidro das cenas de técnica: a cabeça escaneada (Lee Perry-Smith, Infinite-Realities,
 * CC BY 3.0, em public/models/tutorial) cortada no pescoço, e um tronco feito aqui, em anéis, que
 * respira (abdômen, costelas e peito). A câmera e a projeção são contas simples, sem three, para
 * a camada 2D saber onde ficam o nariz, a garganta e o umbigo mesmo antes do 3D carregar.
 *
 * Unidades da cabeça (as mesmas do tutorial das narinas): altura da cabeça escaneada = 2, y para
 * cima, z para a frente (para onde o rosto olha), a direita da pessoa em -x.
 */

export type V3 = readonly [number, number, number]

/* ── Pontos do corpo ─────────────────────────────────────────────────── */

export const BODY = {
  crown: [-0.03, 1.0, -0.02] as V3,
  brow: [-0.03, 0.5, 0.56] as V3,
  nose: [-0.03, 0.215, 0.6] as V3,
  mouth: [-0.025, 0.085, 0.55] as V3,
  chin: [-0.03, -0.2, 0.42] as V3,
  eyeR: [-0.19, 0.43, 0.43] as V3,
  eyeL: [0.13, 0.43, 0.43] as V3,
  earR: [-0.5, 0.3, -0.04] as V3,
  earL: [0.45, 0.3, -0.04] as V3,
  glottis: [-0.03, -0.3, 0.1] as V3,
  heart: [-0.03, -1.5, -0.08] as V3,
  diaphragm: -2.0,
  navel: [-0.02, -2.78, 0.3] as V3,
  center: [-0.02, -3.0, -0.12] as V3,
  base: [-0.02, -3.96, -0.16] as V3,
}

/** Caminho do ar pelo nariz: de fora até a traqueia, dentro do pescoço. */
export const NOSE_ROUTE: V3[] = [
  [-0.03, 0.17, 0.98], [-0.03, 0.2, 0.74], [-0.03, 0.215, 0.58], [-0.03, 0.27, 0.4], [-0.03, 0.25, 0.2],
  [-0.03, 0.14, 0.07], [-0.03, -0.02, 0.06], [-0.03, -0.18, 0.09], [-0.03, -0.3, 0.1], [-0.03, -0.5, 0.06],
  [-0.03, -0.8, 0.0], [-0.03, -1.15, -0.05],
]
/** Caminho do ar pela boca, que se junta ao do nariz na garganta. */
export const MOUTH_ROUTE: V3[] = [
  [-0.025, 0.07, 1.0], [-0.025, 0.08, 0.76], [-0.025, 0.085, 0.55], [-0.025, 0.09, 0.36], [-0.03, 0.06, 0.18],
  [-0.03, -0.04, 0.07], [-0.03, -0.18, 0.09], [-0.03, -0.3, 0.1], [-0.03, -0.5, 0.06], [-0.03, -0.8, 0.0],
  [-0.03, -1.15, -0.05],
]

/* ── Câmera ───────────────────────────────────────────────────────────── */

export type Cam = {yaw: number; pitch: number; dist: number; target: V3; fov: number}
export type Projected = [number, number, number]

const ASPECT = W / H

/** Base da câmera em órbita: yaw 0 olha o rosto de frente; positivo gira para a esquerda da pessoa. */
export function camBasis(c: Cam) {
  const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw)
  const fwd: V3 = [-sy * cp, -sp, -cy * cp]
  const pos: V3 = [c.target[0] - fwd[0] * c.dist, c.target[1] - fwd[1] * c.dist, c.target[2] - fwd[2] * c.dist]
  const right = norm(cross(fwd, [0, 1, 0]))
  const up = cross(right, fwd)
  return {pos, fwd, right, up, f: 1 / Math.tan(c.fov / 2)}
}

/** Ponto do corpo na tela (unidades do palco, 300 × 340) e a profundidade (distância à câmera). */
export function projector(c: Cam) {
  const b = camBasis(c)
  return (p: V3): Projected => {
    const d: V3 = [p[0] - b.pos[0], p[1] - b.pos[1], p[2] - b.pos[2]]
    const z = dot3(d, b.fwd)
    const x = dot3(d, b.right) * b.f / ASPECT / Math.max(0.05, z)
    const y = dot3(d, b.up) * b.f / Math.max(0.05, z)
    return [(x + 1) / 2 * W, (1 - y) / 2 * H, z]
  }
}

export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/** Curva suave (Catmull-Rom) por pontos 3D, amostrada por comprimento. */
export function route3(points: readonly V3[], samples = 160) {
  const at0 = (u: number): V3 => {
    const n = points.length - 1
    const f = Math.min(n - 1e-6, Math.max(0, u * n))
    const i = Math.floor(f), t = f - i
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n, i + 2)]
    const c = (k: number) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)
    return [c(0), c(1), c(2)]
  }
  const raw: V3[] = []
  const len: number[] = [0]
  for (let i = 0; i <= samples; i++) {
    raw.push(at0(i / samples))
    if (i) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]))
  }
  const total = len[samples]
  /** Ponto a uma fração u (0 a 1) do comprimento. */
  const at = (u: number): V3 => {
    const d = Math.min(1, Math.max(0, u)) * total
    let lo = 0, hi = samples
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] < d) lo = m; else hi = m }
    const k = (d - len[lo]) / Math.max(1e-6, len[hi] - len[lo])
    return lerp3(raw[lo], raw[hi], k)
  }
  /** Fração do comprimento onde a curva passa mais perto de uma altura. */
  const atY = (y: number) => { let best = 0, gap = Infinity; for (let i = 0; i <= samples; i++) { const g = Math.abs(raw[i][1] - y); if (g < gap) { gap = g; best = len[i] / total } } return best }
  return {at, atY, total}
}

/* ── O que a cena pede ao corpo a cada quadro ────────────────────────── */

export type Pose = {belly: number; ribs: number; chest: number; jaw: number}
export type Spot = {p: V3; r: number; c: RGB; a: number}

export type Rig = {
  cam: Cam
  pose: Pose
  /** Contorno (fresnel), corpo (luz difusa), quanto o vidro escurece o fundo e o esmaecer pelas alturas. */
  look: {rim: RGB; rimK: number; rimPow: number; bodyK: number; base: RGB; baseK: number; occ: number; fadeTop: number; fadeBottom: number; alpha: number}
  /** Luz líquida que enche o tronco até uma altura (Dirga). */
  fill: {on: number; level: number; bottom: number; top: number; lo: RGB; hi: RGB; wave: number}
  /** Faixa de luz que corre pelo corpo na altura y. */
  band: {on: number; y: number; width: number; c: RGB}
  spots: Spot[]
  /** Mãos nas orelhas (Bhramari), de 0 a 1. */
  hands: number
  /** Quanto o 3D já apareceu (0 enquanto carrega). */
  shown: number
  ready: boolean
}

/** Contorno do vidro: lavanda-pérola fria. */
export const GLASS_RIM: RGB = [214, 222, 255]

export function makeRig(cam: Cam): Rig {
  return {
    // Cópia: a cena mexe na câmera a cada quadro a partir da constante, que não pode mudar.
    cam: {...cam, target: [...cam.target] as V3},
    pose: {belly: 0, ribs: 0, chest: 0, jaw: 0},
    // Vidro em lavanda-pérola sobre noite azulada, com brilho verde-menta.
    look: {rim: [...GLASS_RIM] as RGB, rimK: 1.55, rimPow: 3.2, bodyK: 0.5, base: [30, 36, 66], baseK: 1, occ: 0.9, fadeTop: 2, fadeBottom: -6, alpha: 1},
    fill: {on: 0, level: -4, bottom: -4.05, top: -1, lo: [185, 160, 255], hi: [228, 255, 244], wave: 0.02},
    band: {on: 0, y: 0, width: 0.3, c: [108, 232, 186]},
    spots: [],
    hands: 0,
    shown: 0,
    ready: false,
  }
}

/* ── A cabeça: leitura do GLB, solda, corte no pescoço e normais ─────── */

/** Crédito exigido pela licença da cabeça escaneada (CC BY 3.0), mostrado onde ela aparece. */
export const HEAD_CREDIT = 'Cabeça 3D: Lee Perry-Smith, Infinite-Realities (CC BY 3.0)'

export const NECK_Y = -0.34

export type HeadMesh = {pos: Float32Array; nrm: Float32Array; idx: Uint32Array; ring: number[]; ringCenterZ: number}

let headPromise: Promise<HeadMesh> | null = null

export function loadHead(): Promise<HeadMesh> {
  headPromise ??= fetch('/models/cabeca.glb').then(r => r.arrayBuffer()).then(buildHead).catch(e => { headPromise = null; throw e })
  return headPromise
}

function buildHead(buf: ArrayBuffer): HeadMesh {
  const dv = new DataView(buf)
  const jsonLen = dv.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)))
  const bin = 20 + jsonLen + 8
  const access = (i: number) => {
    const a = json.accessors[i]
    const v = json.bufferViews[a.bufferView]
    return {count: a.count as number, type: a.componentType as number, off: bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)}
  }
  const prim = json.meshes[0].primitives[0]
  const P = access(prim.attributes.POSITION)
  const I = access(prim.indices)
  const raw = new Float32Array(buf.slice(P.off, P.off + P.count * 12))
  const rawIdx = I.type === 5125 ? new Uint32Array(buf.slice(I.off, I.off + I.count * 4)) : Uint32Array.from(new Uint16Array(buf.slice(I.off, I.off + I.count * 2)))

  // Centraliza e põe a altura em 2 (como o tutorial das narinas).
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < P.count; i++) for (let c = 0; c < 3; c++) { const v = raw[i * 3 + c]; if (v < min[c]) min[c] = v; if (v > max[c]) max[c] = v }
  const mid = [0, 1, 2].map(c => (min[c] + max[c]) / 2)
  const s = 2 / (max[1] - min[1])

  // Solda os vértices repetidos nas costuras da textura: a malha fica fechada e lisa.
  const where = new Map<string, number>()
  const remap = new Uint32Array(P.count)
  const pts: number[] = []
  for (let i = 0; i < P.count; i++) {
    const x = (raw[i * 3] - mid[0]) * s, y = (raw[i * 3 + 1] - mid[1]) * s, z = (raw[i * 3 + 2] - mid[2]) * s
    const key = Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4)
    let id = where.get(key)
    if (id === undefined) { id = pts.length / 3; where.set(key, id); pts.push(x, y, z) }
    remap[i] = id
  }

  // Corte no pescoço: fica o que está acima de NECK_Y; os triângulos cortados ganham vértices no plano.
  const cut = new Map<string, number>()
  const cutAt = (a: number, b: number) => {
    const key = a < b ? a + ':' + b : b + ':' + a
    let id = cut.get(key)
    if (id === undefined) {
      const ya = pts[a * 3 + 1], yb = pts[b * 3 + 1]
      const k = (NECK_Y - ya) / (yb - ya)
      id = pts.length / 3
      pts.push(pts[a * 3] + (pts[b * 3] - pts[a * 3]) * k, NECK_Y, pts[a * 3 + 2] + (pts[b * 3 + 2] - pts[a * 3 + 2]) * k)
      cut.set(key, id)
    }
    return id
  }
  const tris: number[] = []
  const edges = new Map<number, number>()
  for (let t = 0; t < rawIdx.length; t += 3) {
    const v = [remap[rawIdx[t]], remap[rawIdx[t + 1]], remap[rawIdx[t + 2]]]
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue
    const inside = v.map(i => pts[i * 3 + 1] >= NECK_Y)
    const n = inside.filter(Boolean).length
    if (n === 3) { tris.push(v[0], v[1], v[2]); continue }
    if (n === 0) continue
    const poly: number[] = []
    let enter = -1, leave = -1
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3]
      if (inside[e]) poly.push(a)
      if (inside[e] !== inside[(e + 1) % 3]) {
        const c = cutAt(a, b)
        poly.push(c)
        if (inside[e]) leave = c; else enter = c
      }
    }
    for (let k = 1; k + 1 < poly.length; k++) tris.push(poly[0], poly[k], poly[k + 1])
    // A borda nova vai de onde o contorno sai da parte guardada até onde volta a entrar.
    edges.set(leave, enter)
  }

  // Anel da borda, em ordem.
  const ring: number[] = []
  const start = edges.keys().next().value as number
  for (let cur = start, guard = 0; guard < 4000; guard++) {
    ring.push(cur)
    const next = edges.get(cur)
    if (next === undefined || next === start) break
    cur = next
  }
  let cz = 0
  for (const i of ring) cz += pts[i * 3 + 2]
  cz /= ring.length

  // Reindexa só o que sobrou.
  const used = new Int32Array(pts.length / 3).fill(-1)
  const pos: number[] = []
  const take = (i: number) => { if (used[i] < 0) { used[i] = pos.length / 3; pos.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]) } return used[i] }
  const idx = new Uint32Array(tris.length)
  for (let i = 0; i < tris.length; i++) idx[i] = take(tris[i])
  const P32 = new Float32Array(pos)
  const nrm = vertexNormals(P32, idx)
  return {pos: P32, nrm, idx, ring: ring.map(take), ringCenterZ: cz}
}

/** Normais suaves, pesadas pela área dos triângulos. */
export function vertexNormals(pos: Float32Array, idx: Uint32Array, out = new Float32Array(pos.length)) {
  out.fill(0)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    for (const k of [a, b, c]) { out[k] += nx; out[k + 1] += ny; out[k + 2] += nz }
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1
    out[i] /= l; out[i + 1] /= l; out[i + 2] /= l
  }
  return out
}

/** Boca: abre girando o queixo em torno da articulação, à frente das orelhas. */
export function jawWeights(pos: Float32Array) {
  const w = new Float32Array(pos.length / 3)
  for (let i = 0; i < w.length; i++) {
    const y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    const below = smoothstep(0.092, 0.06, y)
    const front = smoothstep(-0.12, 0.22, z)
    const tail = smoothstep(NECK_Y, -0.16, y)
    w[i] = below * front * tail
  }
  return w
}
export const JAW_PIVOT: V3 = [0, 0.2, -0.06]

function smoothstep(a: number, b: number, x: number) { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/* ── O tronco, em anéis ───────────────────────────────────────────────── */

/** Medidas do tronco por altura: meia largura, frente e costas a partir do eixo, centro em z e o quanto a seção é quadrada. */
const TORSO: readonly (readonly [number, number, number, number, number, number])[] = [
  // y      a     f     b     cz     p
  [-0.34, 0.45, 0.36, 0.36, -0.14, 2.0],
  [-0.42, 0.58, 0.36, 0.4, -0.15, 2.2],
  [-0.52, 0.86, 0.38, 0.44, -0.16, 2.6],
  [-0.64, 1.02, 0.42, 0.47, -0.17, 3.0],
  [-0.8, 1.07, 0.46, 0.5, -0.17, 3.0],
  [-1.0, 1.03, 0.52, 0.52, -0.17, 2.8],
  [-1.18, 0.92, 0.56, 0.53, -0.17, 2.6],
  [-1.38, 0.86, 0.58, 0.52, -0.17, 2.5],
  [-1.62, 0.83, 0.55, 0.5, -0.17, 2.5],
  [-1.9, 0.78, 0.49, 0.47, -0.17, 2.5],
  [-2.2, 0.71, 0.44, 0.42, -0.16, 2.4],
  [-2.5, 0.68, 0.43, 0.38, -0.13, 2.4],
  [-2.8, 0.71, 0.45, 0.38, -0.12, 2.4],
  [-3.1, 0.77, 0.45, 0.44, -0.13, 2.5],
  [-3.4, 0.84, 0.42, 0.52, -0.16, 2.6],
  [-3.65, 0.86, 0.36, 0.54, -0.18, 2.6],
  [-3.88, 0.78, 0.26, 0.46, -0.18, 2.4],
  [-4.0, 0.52, 0.14, 0.28, -0.18, 2.2],
  [-4.05, 0.2, 0.05, 0.1, -0.18, 2.0],
]
export const TORSO_BOTTOM = -4.05
const STEP_Y = 0.05

function torsoAt(y: number) {
  const n = TORSO.length
  let i = 0
  while (i < n - 2 && TORSO[i + 1][0] > y) i++
  const r1 = TORSO[i], r2 = TORSO[i + 1]
  const r0 = TORSO[Math.max(0, i - 1)], r3 = TORSO[Math.min(n - 1, i + 2)]
  const t = Math.min(1, Math.max(0, (r1[0] - y) / (r1[0] - r2[0])))
  const c = (k: number) => 0.5 * (2 * r1[k] + (-r0[k] + r2[k]) * t + (2 * r0[k] - 5 * r1[k] + 4 * r2[k] - r3[k]) * t * t + (-r0[k] + 3 * r1[k] - 3 * r2[k] + r3[k]) * t * t * t)
  return {a: c(1), f: c(2), b: c(3), cz: c(4), p: c(5)}
}

const bump = (y: number, c: number, w: number) => Math.exp(-(((y - c) / w) ** 2))
const spow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e

/** Seção do tronco numa altura, já com a respiração (abdômen, costelas e peito). */
function section(y: number, pose: Pose) {
  const sh = torsoAt(y)
  const belly = pose.belly * bump(y, -2.82, 0.5)
  const ribs = pose.ribs * bump(y, -1.95, 0.38)
  const chest = pose.chest * bump(y, -1.42, 0.32)
  return {
    a: sh.a + 0.07 * ribs + 0.02 * belly,
    f: sh.f + 0.11 * belly + 0.03 * ribs + 0.05 * chest,
    bk: sh.b + 0.02 * ribs,
    cz: sh.cz,
    e: 2 / sh.p,
    lift: 0.025 * chest,
  }
}

/** Anel na superfície do tronco (ou por dentro, com k < 1), para a camada 2D desenhar cortes e costelas. */
export function torsoRing(y: number, pose: Pose, k = 1, n = 56, from = 0, to = Math.PI * 2): V3[] {
  const {a, f, bk, cz, e, lift} = section(y, pose)
  const out: V3[] = []
  for (let i = 0; i <= n; i++) {
    const th = from + (to - from) * i / n
    const c = Math.cos(th), s = Math.sin(th)
    out.push([a * k * spow(c, e), y + lift, cz + (s > 0 ? f : bk) * k * spow(s, e)])
  }
  return out
}

export type Torso = {pos: Float32Array; nrm: Float32Array; idx: Uint32Array; update: (pose: Pose) => void}

/** O tronco começa exatamente no anel do pescoço da cabeça e desce até o assento. */
export function buildTorso(head: HeadMesh): Torso {
  const ring = head.ring
  const M = ring.length
  const theta = ring.map(i => Math.atan2(head.pos[i * 3 + 2] - head.ringCenterZ, head.pos[i * 3]))
  // Anel no sentido crescente do ângulo.
  const sign = (() => { let s = 0; for (let i = 0; i < M; i++) { let d = theta[(i + 1) % M] - theta[i]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; s += d } return s })()
  const order = sign >= 0 ? ring.map((_, i) => i) : ring.map((_, i) => M - 1 - i)
  const K = Math.round((NECK_Y - TORSO_BOTTOM) / STEP_Y)
  const count = M * (K + 1) + 1
  const pos = new Float32Array(count * 3)
  const nrm = new Float32Array(count * 3)
  const tris: number[] = []
  for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) {
    const a = k * M + j, b = k * M + (j + 1) % M, c = (k + 1) * M + j, d = (k + 1) * M + (j + 1) % M
    tris.push(a, c, b, b, c, d)
  }
  const cap = M * (K + 1)
  for (let j = 0; j < M; j++) tris.push(K * M + j, cap, K * M + (j + 1) % M)
  const idx = new Uint32Array(tris)
  // Confere o sentido dos triângulos pela normal de fora; inverte se preciso.
  const base = order.map(o => ring[o])

  const update = (pose: Pose) => {
    for (let k = 0; k <= K; k++) {
      const y0 = NECK_Y - k * STEP_Y
      const blend = smoothstep(0, 0.16, k * STEP_Y)
      const {a, f, bk, cz, e, lift} = section(y0, pose)
      for (let j = 0; j < M; j++) {
        const hv = base[j]
        const th = theta[order[j]]
        const c = Math.cos(th), s = Math.sin(th)
        const px = a * spow(c, e)
        const pz = cz + (s > 0 ? f : bk) * spow(s, e)
        const hx = head.pos[hv * 3], hz = head.pos[hv * 3 + 2]
        const o = (k * M + j) * 3
        pos[o] = hx + (px - hx) * blend
        pos[o + 1] = y0 + lift
        pos[o + 2] = hz + (pz - hz) * blend
      }
    }
    const last = TORSO_BOTTOM
    pos[cap * 3] = 0; pos[cap * 3 + 1] = last - 0.01; pos[cap * 3 + 2] = torsoAt(last).cz
    vertexNormals(pos, idx, nrm)
  }
  update({belly: 0, ribs: 0, chest: 0, jaw: 0})
  // Se as normais apontam para dentro, os triângulos estão ao contrário.
  const probe = (K >> 1) * M
  const out = (pos[probe * 3] - 0) * nrm[probe * 3] + (pos[probe * 3 + 2] - torsoAt(pos[probe * 3 + 1]).cz) * nrm[probe * 3 + 2]
  if (out < 0) {
    for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x }
    update({belly: 0, ribs: 0, chest: 0, jaw: 0})
  }
  return {pos, nrm, idx, update}
}
