import {HoloCanvas} from '../holo/HoloCanvas.tsx'
import type {SceneId} from '../data/practices.ts'
import {mandibula, MANDIBULA_CAM} from './mandibula.ts'
import {alternada, FRONT_CAM, NOSE_CAM, zumbido} from './face.ts'
import {BODY_CAM, ritmo, sono, SLEEP_CAM} from './body.ts'

/** Cena de luz de cada prática sobre o corpo de vidro (a pausa em silêncio usa só as ondas). */
const SCENES = {
  mandibula: {make: mandibula, cam: MANDIBULA_CAM},
  zumbido: {make: zumbido, cam: FRONT_CAM},
  alternada: {make: alternada, cam: NOSE_CAM},
  ritmo: {make: ritmo, cam: BODY_CAM},
  sono: {make: sono, cam: SLEEP_CAM},
} as const

export const hasHoloScene = (cena: SceneId) => cena in SCENES

export function PracticeScene({cena}: {cena: SceneId}) {
  const scene = SCENES[cena as keyof typeof SCENES]
  if (!scene) return null
  return <HoloCanvas key={cena} make={scene.make} cam={scene.cam} step={0} />
}
