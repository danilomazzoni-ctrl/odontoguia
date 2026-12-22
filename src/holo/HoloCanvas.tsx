import {useEffect, useRef, useState} from 'react'
import {useStageCanvas, type Stage} from './stage-canvas.ts'
import {buildTorso, camBasis, JAW_PIVOT, jawWeights, loadHead, makeRig, projector, vertexNormals, type Cam, type Projected, type Rig, type V3} from './holo.ts'

/**
 * Palco do corpo de vidro, reaproveitado do Fractal (HoloCanvas.tsx): o 3D (three, carregado sob
 * demanda) fica atrás e a camada 2D (useStageCanvas) desenha por cima os feixes de luz, o ar e as
 * legendas. A cena escreve no `rig` a câmera, a postura e as luzes de cada quadro; este palco
 * aplica tudo e desenha o 3D em seguida. Sem WebGL, a cena continua só com a camada 2D.
 * As mãos de vidro do Fractal (Bhramari com os dedos nos ouvidos) ficaram de fora.
 */

export type HoloDraw = (g: CanvasRenderingContext2D, s: Stage, t: number, dt: number, step: number, rig: Rig, at: (p: V3) => Projected) => void

type GL = {render: (rig: Rig, t: number) => void; dispose: () => void; canvas: HTMLCanvasElement}

export function HoloCanvas({make, cam, step}: {make: () => HoloDraw; cam: Cam; step: number}) {
  const [draw] = useState(make)
  const [rig] = useState(() => makeRig(cam))
  const host = useRef<HTMLDivElement>(null)
  const gl = useRef<GL | null>(null)
  const clock = useRef(0)
  const ref = useStageCanvas((g, s, t, dt) => {
    // O 3D aparece no tempo real, mesmo com a prática pausada (antes do primeiro toque).
    const now = performance.now()
    const real = clock.current ? Math.min(0.1, (now - clock.current) / 1000) : 0
    clock.current = now
    if (rig.ready) rig.shown = Math.min(1, rig.shown + real * 1.2)
    draw(g, s, t, dt, step, rig, projector(rig.cam))
    gl.current?.render(rig, t)
  })
  useEffect(() => {
    const box = host.current
    if (!box) return
    let stop = false
    void startGL(box).then(made => {
      if (stop) { made?.dispose(); return }
      gl.current = made
      rig.ready = Boolean(made)
    })
    return () => { stop = true; gl.current?.dispose(); gl.current = null }
  }, [rig])
  return <div className="fx-stage" aria-hidden="true" ref={host}><canvas ref={ref} width={300} height={340}/></div>
}

// O corpo fica na origem: as contas de altura (esmaecer, faixas, pontos) usam a posição no mundo,
// e assim valem também para as mãos (malha com ossos).
const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vW = w.xyz;
  vL = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`

const FRAG = /* glsl */`
uniform vec3 uCam;
uniform vec3 uKey;
uniform vec3 uRim;
uniform vec3 uBase;
uniform float uRimK;
uniform float uRimPow;
uniform float uBodyK;
uniform float uBaseK;
uniform float uOcc;
uniform float uAlpha;
uniform vec2 uFade;
uniform float uTime;
uniform vec4 uFill;
uniform vec2 uFillSpan;
uniform vec3 uFillLo;
uniform vec3 uFillHi;
uniform vec4 uBand;
uniform vec3 uBandC;
uniform vec4 uSpot[4];
uniform vec4 uSpotC[4];
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vW);
  if (!gl_FrontFacing) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - ndv, uRimPow);
  float key = clamp(dot(N, normalize(uKey)) * 0.5 + 0.5, 0.0, 1.0);
  float fade = smoothstep(uFade.y, uFade.x, vL.y);
  float bodyK = mix(uBodyK, 1.0, smoothstep(-0.9, -0.3, vL.y));
  vec3 col = uBase * (0.18 + 0.82 * key * key) * uBaseK * bodyK + uRim * rim * uRimK * mix(0.8, 1.0, bodyK);
  // Luz que enche o tronco de baixo para cima.
  if (uFill.y > 0.001) {
    float surf = uFill.x + uFill.z * (sin(vL.x * 9.0 + uTime * 1.6) + 0.5 * sin(vL.z * 13.0 - uTime * 1.1));
    float below = smoothstep(surf + 0.025, surf - 0.025, vL.y) * step(uFillSpan.x, vL.y);
    float k = clamp((vL.y - uFillSpan.x) / max(0.01, uFillSpan.y - uFillSpan.x), 0.0, 1.0);
    vec3 fc = mix(uFillLo, uFillHi, k);
    float line = exp(-pow((vL.y - surf) / 0.03, 2.0));
    col += fc * uFill.y * (below * (0.12 + 0.3 * ndv + 0.35 * rim) + line * 0.8);
  }
  // Faixa que corre pelo corpo.
  if (uBand.z > 0.001) {
    float d = (vL.y - uBand.x) / max(0.01, uBand.y);
    col += uBandC * uBand.z * exp(-d * d) * (0.35 + 0.65 * rim + 0.3 * ndv);
  }
  for (int i = 0; i < 4; i++) {
    if (uSpotC[i].a > 0.001) {
      vec3 d = vL - uSpot[i].xyz;
      col += uSpotC[i].rgb * uSpotC[i].a * exp(-dot(d, d) / (uSpot[i].w * uSpot[i].w)) * (0.45 + 0.55 * ndv + 0.3 * rim);
    }
  }
  float a = uAlpha * fade;
  gl_FragColor = vec4(col * a, uOcc * a);
}`

export async function startGL(box: HTMLDivElement): Promise<GL | null> {
  try {
    const THREE = await import('three')
    const head = await loadHead()
    const torso = buildTorso(head)
    const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, premultipliedAlpha: true})
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    const canvas = renderer.domElement
    canvas.className = 'holo-gl'
    box.prepend(canvas)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 300 / 340, 0.1, 60)

    const toVec = (c: readonly number[], k = 255) => new THREE.Vector3(c[0] / k, c[1] / k, c[2] / k)
    const uniforms = {
      uCam: {value: new THREE.Vector3()},
      uKey: {value: new THREE.Vector3(0.6, 0.7, 0.8)},
      uRim: {value: new THREE.Vector3()},
      uBase: {value: new THREE.Vector3()},
      uRimK: {value: 1}, uRimPow: {value: 3}, uBodyK: {value: 0.6}, uBaseK: {value: 1}, uOcc: {value: 0.5}, uAlpha: {value: 0}, uTime: {value: 0},
      uFade: {value: new THREE.Vector2(2, -6)},
      uFill: {value: new THREE.Vector4()}, uFillSpan: {value: new THREE.Vector2()},
      uFillLo: {value: new THREE.Vector3()}, uFillHi: {value: new THREE.Vector3()},
      uBand: {value: new THREE.Vector4()}, uBandC: {value: new THREE.Vector3()},
      uSpot: {value: [0, 1, 2, 3].map(() => new THREE.Vector4())},
      uSpotC: {value: [0, 1, 2, 3].map(() => new THREE.Vector4())},
    }
    const glass = new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    })
    // A casca escreve só a profundidade, um pouco recuada: o vidro mostra apenas a superfície mais próxima.
    const depth = new THREE.MeshBasicMaterial({colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})

    const headGeo = new THREE.BufferGeometry()
    const headPos = new THREE.BufferAttribute(head.pos.slice(), 3)
    const headNrm = new THREE.BufferAttribute(head.nrm.slice(), 3)
    headGeo.setAttribute('position', headPos)
    headGeo.setAttribute('normal', headNrm)
    headGeo.setIndex(new THREE.BufferAttribute(head.idx, 1))
    const torsoGeo = new THREE.BufferGeometry()
    const torsoPos = new THREE.BufferAttribute(torso.pos, 3)
    const torsoNrm = new THREE.BufferAttribute(torso.nrm, 3)
    torsoGeo.setAttribute('position', torsoPos)
    torsoGeo.setAttribute('normal', torsoNrm)
    torsoGeo.setIndex(new THREE.BufferAttribute(torso.idx, 1))
    for (const geo of [headGeo, torsoGeo]) {
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1.5, 0), 4)
      const shell = new THREE.Mesh(geo, depth)
      shell.renderOrder = 0
      const lit = new THREE.Mesh(geo, glass)
      lit.renderOrder = 1
      scene.add(shell, lit)
    }

    // Costura do pescoço: a cabeça e o tronco dividem a mesma normal na borda.
    const seam = () => {
      for (let j = 0; j < head.ring.length; j++) {
        const hv = head.ring[j]
        let best = 0, gap = Infinity
        for (let m = 0; m < head.ring.length; m++) {
          const d = Math.hypot(torso.pos[m * 3] - head.pos[hv * 3], torso.pos[m * 3 + 2] - head.pos[hv * 3 + 2])
          if (d < gap) { gap = d; best = m }
        }
        const nx = head.nrm[hv * 3] + torso.nrm[best * 3], ny = head.nrm[hv * 3 + 1] + torso.nrm[best * 3 + 1], nz = head.nrm[hv * 3 + 2] + torso.nrm[best * 3 + 2]
        const l = Math.hypot(nx, ny, nz) || 1
        headNrm.setXYZ(hv, nx / l, ny / l, nz / l)
        torsoNrm.setXYZ(best, nx / l, ny / l, nz / l)
      }
    }
    seam()
    headNrm.needsUpdate = true

    const jawW = jawWeights(head.pos)
    const live = head.pos.slice()
    const liveN = new Float32Array(head.nrm.length)
    let lastJaw = 0
    let lastPose = ''

    const render = (rig: Rig, t: number) => {
      const p = rig.pose
      const poseKey = [p.belly, p.ribs, p.chest].map(v => v.toFixed(3)).join(',')
      if (poseKey !== lastPose) {
        lastPose = poseKey
        torso.update(p)
        seam()
        torsoPos.needsUpdate = true
        torsoNrm.needsUpdate = true
      }
      if (Math.abs(p.jaw - lastJaw) > 0.002) {
        lastJaw = p.jaw
        const ang = 0.42 * p.jaw
        const c = Math.cos(ang), s = Math.sin(ang)
        for (let i = 0; i < jawW.length; i++) {
          const w = jawW[i]
          const y = head.pos[i * 3 + 1] - JAW_PIVOT[1], z = head.pos[i * 3 + 2] - JAW_PIVOT[2]
          // Gira para baixo e para trás em torno do eixo x da articulação.
          const ry = y * c - z * s, rz = y * s + z * c
          live[i * 3 + 1] = head.pos[i * 3 + 1] + (ry + JAW_PIVOT[1] - head.pos[i * 3 + 1]) * w
          live[i * 3 + 2] = head.pos[i * 3 + 2] + (rz + JAW_PIVOT[2] - head.pos[i * 3 + 2]) * w
        }
        headPos.copyArray(live)
        headPos.needsUpdate = true
        vertexNormals(live, head.idx, liveN)
        headNrm.copyArray(liveN)
        seam()
        headNrm.needsUpdate = true
      }
      const b = camBasis(rig.cam)
      camera.fov = rig.cam.fov * 180 / Math.PI
      camera.position.set(b.pos[0], b.pos[1], b.pos[2])
      camera.up.set(0, 1, 0)
      camera.lookAt(rig.cam.target[0], rig.cam.target[1], rig.cam.target[2])
      camera.updateProjectionMatrix()
      const L = rig.look
      uniforms.uCam.value.set(b.pos[0], b.pos[1], b.pos[2])
      uniforms.uRim.value.copy(toVec(L.rim))
      uniforms.uBase.value.copy(toVec(L.base))
      uniforms.uRimK.value = L.rimK
      uniforms.uRimPow.value = L.rimPow
      uniforms.uBodyK.value = L.bodyK
      uniforms.uBaseK.value = L.baseK
      uniforms.uOcc.value = L.occ
      uniforms.uAlpha.value = L.alpha * rig.shown
      uniforms.uFade.value.set(L.fadeTop, L.fadeBottom)
      uniforms.uTime.value = t
      const F = rig.fill
      uniforms.uFill.value.set(F.level, F.on, F.wave, 0)
      uniforms.uFillSpan.value.set(F.bottom, F.top)
      uniforms.uFillLo.value.copy(toVec(F.lo))
      uniforms.uFillHi.value.copy(toVec(F.hi))
      uniforms.uBand.value.set(rig.band.y, rig.band.width, rig.band.on, 0)
      uniforms.uBandC.value.copy(toVec(rig.band.c))
      for (let i = 0; i < 4; i++) {
        const sp = rig.spots[i]
        if (sp) { uniforms.uSpot.value[i].set(sp.p[0], sp.p[1], sp.p[2], sp.r); uniforms.uSpotC.value[i].set(sp.c[0] / 255, sp.c[1] / 255, sp.c[2] / 255, sp.a) }
        else uniforms.uSpotC.value[i].set(0, 0, 0, 0)
      }
      const w = box.clientWidth
      const h = Math.round(w * 340 / 300)
      if (canvas.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false)
      renderer.render(scene, camera)
    }
    const dispose = () => {
      headGeo.dispose(); torsoGeo.dispose(); glass.dispose(); depth.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
    return {render, dispose, canvas}
  } catch {
    return null
  }
}
