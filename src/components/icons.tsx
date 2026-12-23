import {ArrowLeftRight, CircleDashed, ClipboardList, Moon, Shield, Smile, Timer, Waves, Wind, type LucideProps} from 'lucide-react'
import type {PracticeIcon} from '../data/practices.ts'
import type {Guide} from '../data/hygiene.ts'
import {STROKE} from './ui.tsx'

type IconProps = {className?: string; strokeWidth?: number}

/** Escova de dentes em traço fino (o lucide não tem uma). */
export function Toothbrush({className = '', strokeWidth = STROKE}: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g transform="rotate(-42 12 12)">
        <path d="M1.8 14.6h9.6a1.25 1.25 0 0 1 0 2.5H1.8a1.25 1.25 0 0 1 0-2.5Z" />
        <path d="M12.6 15.85h9.2" />
        <path d="M14.4 15.4v-3.9M16.6 15.4v-3.9M18.8 15.4v-3.9M21 15.4v-3.9" />
      </g>
    </svg>
  )
}

/** Alinhador transparente: a silhueta de uma arcada em U. */
export function Aligner({className = '', strokeWidth = STROKE}: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9.5c0 4.7 4 8 9 8s9-3.3 9-8" />
      <path d="M6 9.8c.4 2.9 3 5 6 5s5.6-2.1 6-5" />
      <path d="M3 9.5h3M18 9.5h3M8.5 13.3l-.6 1.6M12 14.8v1.8M15.5 13.3l.6 1.6" />
    </svg>
  )
}

/** Fio dental em movimento de "C" contornando um dente. */
export function Floss({className = '', strokeWidth = STROKE}: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.5 5.5c1.1 0 2 .6 3.5.6s2.4-.6 3.5-.6c2.1 0 3.2 1.8 2.9 4.2-.3 2.5-1.1 5.6-1.8 7.5-.3.8-1.1.8-1.5.1l-1.1-2.5c-.4-.9-1.6-.9-2 0l-1.1 2.5c-.4.7-1.2.7-1.5-.1-.7-1.9-1.5-5-1.8-7.5-.3-2.4.8-4.2 2.9-4.2Z" />
      <path d="M3 10.5c1.8 0 2.5 1.8 4.4 2.1" />
      <path d="M21 10.5c-1.8 0-2.5 1.8-4.4 2.1" />
    </svg>
  )
}

export function ClipboardIcon(props: IconProps) {
  return <ClipboardList {...(props as LucideProps)} strokeWidth={props.strokeWidth ?? STROKE} />
}

export function WavesIcon(props: IconProps) {
  return <Waves {...(props as LucideProps)} strokeWidth={props.strokeWidth ?? STROKE} />
}

const PRACTICE_ICONS = {
  waves: Waves,
  'circle-dashed': CircleDashed,
  wind: Wind,
  moon: Moon,
  timer: Timer,
  'arrow-left-right': ArrowLeftRight,
} as const

export function PracticeGlyph({icon, className = ''}: {icon: PracticeIcon; className?: string}) {
  const Icon = PRACTICE_ICONS[icon]
  return <Icon className={className} strokeWidth={STROKE} aria-hidden="true" />
}

export function GuideGlyph({icon, className = ''}: {icon: Guide['icone']; className?: string}) {
  if (icon === 'brush') return <Toothbrush className={className} />
  if (icon === 'floss') return <Floss className={className} />
  if (icon === 'aligner') return <Aligner className={className} />
  const Icon = icon === 'shield' ? Shield : Smile
  return <Icon className={className} strokeWidth={STROKE} aria-hidden="true" />
}
