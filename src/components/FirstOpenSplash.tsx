import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import type {Clinic} from '../data/clinics.ts'
import {CoriolanoPearlLogo} from './svg.tsx'

const seenKey = (slug: string) => `odontoguia.splash.${slug}`

/** Abertura só para o estilo Ardósia, na primeira visita e sem movimento reduzido. */
export function shouldShowSplash(clinic: Clinic): boolean {
  if (clinic.estilo !== 'ardosia' || clinic.marca !== 'coriolano' || clinic.logoUrl) return false
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    return !localStorage.getItem(seenKey(clinic.slug))
  } catch {
    return false
  }
}

// Linha do tempo (ms), igual ao CSS de .splash: o logo voa aos 3000 e pousa aos 3800.
const LANDING_AT = 3350
const DONE_AT = 3850
const SKIP_MS = 320

/**
 * Abertura da primeira visita: o logo nasce em ouro sobre o azul-noite, o nome aparece
 * e o logo voa até o lugar dele no herói ([data-hero-logo]). Um toque pula.
 */
export function FirstOpenSplash({clinic, onLanding, onDone}: {clinic: Clinic; onLanding: () => void; onDone: () => void}) {
  const logoRef = useRef<HTMLDivElement>(null)
  const [skip, setSkip] = useState(false)
  const callbacks = useRef({onLanding, onDone})
  useEffect(() => { callbacks.current = {onLanding, onDone} })

  // Mede o destino antes de pintar: o voo termina exatamente sobre o logo do herói.
  useLayoutEffect(() => {
    try { localStorage.setItem(seenKey(clinic.slug), String(Date.now())) } catch { /* segue sem lembrar */ }
    const logo = logoRef.current
    const target = document.querySelector<HTMLElement>('[data-hero-logo]')
    if (!logo || !target) return
    const a = logo.getBoundingClientRect()
    const b = target.getBoundingClientRect()
    logo.style.setProperty('--dx', `${b.left + b.width / 2 - (a.left + a.width / 2)}px`)
    logo.style.setProperty('--dy', `${b.top + b.height / 2 - (a.top + a.height / 2)}px`)
    logo.style.setProperty('--s', String(b.width / a.width))
  }, [clinic.slug])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const landing = setTimeout(() => callbacks.current.onLanding(), LANDING_AT)
    const done = setTimeout(() => callbacks.current.onDone(), DONE_AT)
    return () => {
      clearTimeout(landing)
      clearTimeout(done)
      document.body.style.overflow = previous
    }
  }, [])

  const handleSkip = () => {
    if (skip) return
    setSkip(true)
    callbacks.current.onLanding()
    setTimeout(() => callbacks.current.onDone(), SKIP_MS)
  }

  return (
    <div className="splash" data-skip={skip} onClick={handleSkip} role="presentation">
      <div className="splash-bg" />
      <div ref={logoRef} className="splash-logo">
        <CoriolanoPearlLogo mode="drawing" />
      </div>
      <p className="splash-word">{clinic.nome}</p>
      <p className="splash-tag">Portal do Paciente</p>
      <p className="splash-skip">Toque para entrar</p>
    </div>
  )
}
