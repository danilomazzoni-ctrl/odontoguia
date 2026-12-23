import {useId, useMemo} from 'react'
import type {QuadrantId} from '../data/hygiene.ts'

/* ── Monograma geométrico ───────────────────────────────────────────── */

/**
 * Monograma minimalista em bronze: as iniciais da clínica dentro de uma moldura geométrica
 * (losango sobre quadrado, traço fino). Desenhado em SVG, nítido em qualquer tela.
 */
export function Monogram({initials, size = 44, className = ''}: {initials: string; size?: number; className?: string}) {
  const text = initials.slice(0, 3).toUpperCase()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label={`Monograma ${text}`}>
      <g fill="none" stroke="var(--accent)" strokeWidth="1" strokeLinejoin="round">
        <rect x="10" y="10" width="44" height="44" opacity="0.55" />
        <path d="M32 4 L60 32 L32 60 L4 32 Z" />
        <path d="M32 14 L50 32 L32 50 L14 32 Z" opacity="0.35" />
        <path d="M10 10 L20 4 M54 10 L44 4 M10 54 L20 60 M54 54 L44 60" opacity="0.45" />
      </g>
      <text
        x="32"
        y="33"
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--accent)"
        style={{fontFamily: 'var(--font-serif)', fontSize: text.length > 2 ? 13 : 16, letterSpacing: '0.06em', fontWeight: 500}}
      >
        {text}
      </text>
    </svg>
  )
}

/* ── Logo: dente ────────────────────────────────────────────────────── */

/** Contorno de um dente (coroa e duas raízes), centrado em (32, 36) numa caixa de 64. */
const TOOTH = 'M20.5 13.5C14 13.5 10 18.6 10 25.6c0 6.6 2.6 10.6 4.8 15.6 2.3 5.4 2.6 15.2 6.6 15.9 4 .7 5-7.4 6.6-11.6.9-2.4 2.1-3.8 4-3.8s3.1 1.4 4 3.8c1.6 4.2 2.6 12.3 6.6 11.6 4-.7 4.3-10.5 6.6-15.9 2.2-5 4.8-9 4.8-15.6 0-7-4-12.1-10.5-12.1-4.7 0-7.2 2.7-11.5 2.7s-6.8-2.7-11.5-2.7Z'
/** Brilho de quatro pontas. */
const SPARKLE = 'M0 -6C.5 -1.6 1.6 -.5 6 0 1.6 .5 .5 1.6 0 6 -.5 1.6 -1.6 .5 -6 0 -1.6 -.5 -.5 -1.6 0 -6Z'

function ToothGlyph({id}: {id: string}) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-stroke`} x1="10" y1="12" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--tone-green)" />
          <stop offset="55%" stopColor="var(--tone-aqua)" />
          <stop offset="100%" stopColor="var(--tone-lilac)" />
        </linearGradient>
        <linearGradient id={`${id}-fill`} x1="16" y1="12" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="var(--tone-lilac-soft)" />
        </linearGradient>
      </defs>
      <path d={TOOTH} fill={`url(#${id}-fill)`} stroke={`url(#${id}-stroke)`} strokeWidth="2.2" strokeLinejoin="round" />
      {/* Reflexo na coroa e linha de sorriso discreta */}
      <path d="M17.5 23.5c.6-3.4 3-5.4 6.4-5.4" fill="none" stroke="var(--tone-green)" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M25 29.5c2 1.8 4.4 2.7 7 2.7s5-.9 7-2.7" fill="none" stroke="var(--tone-lilac)" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" />
    </>
  )
}

/** Logo do portal: dente em traço verde → lilás, com brilho. Estático (cabeçalhos). */
export function ToothMark({size = 44, className = ''}: {size?: number; className?: string}) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="Logo: dente">
      <ToothGlyph id={id} />
      <path d={SPARKLE} transform="translate(52 12) scale(0.9)" fill="var(--tone-lilac)" />
    </svg>
  )
}

/* ── Logo perolado da Odonto Coriolano ─────────────────────────────── */

const CORIOLANO_TOOTH = 'M32 22.8c-4.7 0-8.1-2.8-12.5-2.8-5.4 0-8.9 4.5-8.9 11.4 0 5.6 1.9 9.7 3.8 14.3 1.8 4.4 2.7 11.2 5.8 11.2 2.9 0 3.7-5.9 5.5-10.2 1.2-2.9 3.2-4.6 6.3-4.6s5.1 1.7 6.3 4.6c1.8 4.3 2.6 10.2 5.5 10.2 3.1 0 4-6.8 5.8-11.2 1.9-4.6 3.8-8.7 3.8-14.3 0-6.9-3.5-11.4-8.9-11.4-4.4 0-7.8 2.8-12.5 2.8Z'
const CORIOLANO_WAVE = 'M17.2 23.6c3.8-2.3 7.6-.8 12.1 1.1 3.7 1.6 7.9 1.6 13.8-1.4'
const CORIOLANO_ROOT_L = 'M16.2 30.8c0 5 1.3 8.8 2.9 12.8 1.2 3 1.9 6.6 2.8 8.3'
const CORIOLANO_ROOT_R = 'M47.8 30.8c0 5-1.3 8.8-2.9 12.8-1.2 3-1.9 6.6-2.8 8.3'

function GoldStops() {
  return (
    <>
      <stop offset="0" stopColor="#F7E8C4" />
      <stop offset=".36" stopColor="#CDA55F" />
      <stop offset=".6" stopColor="#9E7634" />
      <stop offset=".82" stopColor="#D9B878" />
      <stop offset="1" stopColor="#F2DFB2" />
    </>
  )
}

export type PearlMode = 'idle' | 'drawing' | 'mini'

/**
 * Logo perolado: disco de pérola com o dente da clínica em azul-ardósia, a onda em ouro,
 * aro dourado que gira devagar e um satélite em órbita. Em 'drawing' o contorno nasce em ouro
 * e assenta na cor da marca (abertura). Em 'mini' fica só o disco e o aro (cabeçalhos).
 */
export function CoriolanoPearlLogo({mode = 'idle', className = ''}: {mode?: PearlMode; className?: string}) {
  const u = `cpl${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg viewBox={mode === 'mini' ? '13 13 94 94' : '0 0 120 120'} className={`cpl cpl-${mode} ${className}`} role="img" aria-label="Logo Odonto Coriolano">
      <defs>
        <linearGradient id={`${u}g`} x1="18" y1="12" x2="102" y2="108" gradientUnits="userSpaceOnUse"><GoldStops /></linearGradient>
        <linearGradient id={`${u}gt`} x1="12" y1="16" x2="52" y2="30" gradientUnits="userSpaceOnUse"><GoldStops /></linearGradient>
        <linearGradient id={`${u}gd`} x1="10" y1="18" x2="54" y2="58" gradientUnits="userSpaceOnUse"><GoldStops /></linearGradient>
        <radialGradient id={`${u}p`} cx="40%" cy="32%" r="74%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset=".62" stopColor="#FCFAF6" />
          <stop offset="1" stopColor="#EEE7DC" />
        </radialGradient>
        <radialGradient id={`${u}a`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#8E7DDF" stopOpacity=".34" />
          <stop offset=".55" stopColor="#8E7DDF" stopOpacity=".12" />
          <stop offset="1" stopColor="#8E7DDF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset=".5" stopColor="#FFF7E2" stopOpacity=".95" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${u}c`}><circle cx="60" cy="60" r="38" /></clipPath>
        <filter id={`${u}f`} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#3E4C78" floodOpacity=".2" />
        </filter>
      </defs>
      <circle className="cpl-aura" cx="60" cy="60" r="59" fill={`url(#${u}a)`} />
      <circle className="cpl-ring2" cx="60" cy="60" r="51.5" fill="none" stroke={`url(#${u}g)`} strokeWidth=".55" opacity=".6" pathLength={1} />
      <circle className="cpl-ring" cx="60" cy="60" r="45" fill="none" stroke={`url(#${u}g)`} strokeWidth={mode === 'mini' ? 2.4 : 1.05} pathLength={1} />
      <g className="cpl-orbit"><circle className="cpl-sat" cx="60" cy="8.5" r="1.9" fill={`url(#${u}g)`} /></g>
      <g className="cpl-float">
        <circle className="cpl-disc" cx="60" cy="60" r={mode === 'mini' ? 41 : 38} fill={`url(#${u}p)`} filter={mode === 'mini' ? undefined : `url(#${u}f)`} />
        <g transform={`translate(60 60.6) scale(${mode === 'mini' ? 1.14 : 1.03}) translate(-32 -38.6)`}>
          <g className="cpl-ink" fill="none" stroke="var(--logo-ink, var(--primary))" strokeLinecap="round" strokeLinejoin="round">
            <path d={CORIOLANO_TOOTH} strokeWidth={mode === 'mini' ? 3.4 : 2.75} />
            <path d={CORIOLANO_ROOT_L} strokeWidth="1.3" opacity=".32" />
            <path d={CORIOLANO_ROOT_R} strokeWidth="1.3" opacity=".32" />
          </g>
          <path className="cpl-wave" d={CORIOLANO_WAVE} fill="none" stroke={`url(#${u}gt)`} strokeWidth={mode === 'mini' ? 2.8 : 2.2} strokeLinecap="round" pathLength={1} />
          <g className="cpl-gold" fill="none" stroke={`url(#${u}gd)`} strokeLinecap="round" strokeLinejoin="round">
            <path d={CORIOLANO_TOOTH} strokeWidth="2.75" pathLength={1} />
          </g>
        </g>
        <g clipPath={`url(#${u}c)`}>
          <g transform="rotate(22 60 60)"><rect className="cpl-shine" x="-28" y="-20" width="30" height="160" fill={`url(#${u}s)`} /></g>
        </g>
      </g>
      <g transform="translate(85 32)"><path className="cpl-spark" d={SPARKLE} fill={`url(#${u}g)`} /></g>
    </svg>
  )
}

/** Logo estático da Odonto Coriolano (cabeçalhos, painel do dentista, tela de senha). */
export function CoriolanoMark({size = 40, className = ''}: {size?: number; className?: string}) {
  return (
    <span className={`inline-block shrink-0 ${className}`} style={{width: size, height: size}}>
      <CoriolanoPearlLogo mode="mini" />
    </span>
  )
}

/** Logo animado da Odonto Coriolano para a tela inicial do paciente. */
export function CoriolanoHeroMark({size = 116}: {size?: number}) {
  return (
    <div className="relative" style={{width: size, height: size}} data-hero-logo>
      <CoriolanoPearlLogo mode="idle" />
    </div>
  )
}

/**
 * Logo animado do herói: o dente flutua devagar, dois halos se expandem como uma respiração
 * e o brilho pisca. Com movimento reduzido, fica parado.
 */
export function HeroMark({size = 112, logoUrl, marca = 'dente'}: {size?: number; logoUrl?: string; marca?: 'dente' | 'monograma' | 'coriolano'}) {
  const id = useId().replace(/:/g, '')
  if (marca === 'coriolano' && !logoUrl) return <CoriolanoHeroMark size={size} />
  return (
    <div className="hero-mark relative grid place-items-center" style={{width: size, height: size}}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--tone-green)" />
            <stop offset="100%" stopColor="var(--tone-lilac)" />
          </linearGradient>
          <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--tone-green-soft)" stopOpacity="1" />
            <stop offset="70%" stopColor="var(--tone-lilac-soft)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--tone-lilac-soft)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="44" fill={`url(#${id}-glow)`} className="hero-glow" />
        <circle cx="60" cy="60" r="34" fill="none" stroke={`url(#${id}-ring)`} strokeWidth="1" className="hero-halo" />
        <circle cx="60" cy="60" r="34" fill="none" stroke={`url(#${id}-ring)`} strokeWidth="1" className="hero-halo hero-halo-2" />
        <circle cx="60" cy="60" r="31" fill="none" stroke={`url(#${id}-ring)`} strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="1.5 4" className="hero-orbit" />
      </svg>
      {logoUrl ? (
        <img src={logoUrl} alt="" className="relative object-contain" style={{width: size * 0.42, height: size * 0.42}} />
      ) : (
        <svg viewBox="0 0 64 64" className="hero-tooth relative" style={{width: size * 0.46, height: size * 0.46}} role="img" aria-label="Logo: dente">
          <ToothGlyph id={id} />
          <path d={SPARKLE} transform="translate(53 11)" fill="var(--tone-lilac)" className="hero-sparkle" />
          <path d={SPARKLE} transform="translate(8 50) scale(0.55)" fill="var(--tone-green)" className="hero-sparkle hero-sparkle-2" />
        </svg>
      )}
    </div>
  )
}

/** Marca da clínica: logo próprio, se houver; senão o dente, monograma ou ícone Coriolano. */
export function ClinicMark({initials, logoUrl, size = 44, marca = 'dente'}: {initials: string; logoUrl?: string; size?: number; marca?: 'dente' | 'monograma' | 'coriolano'}) {
  if (logoUrl) return <img src={logoUrl} alt="" width={size} height={size} className="object-contain" style={{width: size, height: size}} />
  if (marca === 'coriolano') return <CoriolanoMark size={size} />
  if (marca === 'monograma') return <Monogram initials={initials} size={size} />
  return <ToothMark size={size} />
}

/* ── Ondas fractais concêntricas ────────────────────────────────────── */

/**
 * Roseta de ondas concêntricas ultrafinas em gradiente lilás → verde-menta: cada anel é uma curva
 * fechada com lóbulos que giram um pouco a cada nível, formando o padrão fractal do player.
 * A respiração mexe no tamanho via CSS (--breath, gravado pelo motor a cada quadro).
 */
export function FractalWaves({rings = 34, lobes = 9, className = '', behind = false}: {rings?: number; lobes?: number; className?: string; behind?: boolean}) {
  const id = useId().replace(/:/g, '')
  const paths = useMemo(() => {
    const out: {d: string; o: number; w: number}[] = []
    for (let i = 0; i < rings; i++) {
      const k = i / (rings - 1)
      const r = 34 + k * 112
      const depth = 0.03 + 0.07 * Math.sin(k * Math.PI)
      const spin = k * 1.9
      let d = ''
      const n = 180
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2
        const rr = r * (1 + depth * Math.sin(lobes * a + spin) + 0.018 * Math.sin((lobes * 2 + 1) * a - spin * 1.7))
        const x = 160 + Math.cos(a) * rr
        const y = 160 + Math.sin(a) * rr
        d += (j ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)
      }
      out.push({d: d + 'Z', o: 0.22 + 0.7 * Math.sin(Math.PI * Math.pow(k, 0.85)), w: 0.6 + 0.4 * (1 - k)})
    }
    return out
  }, [rings, lobes])
  return (
    <svg viewBox="0 0 320 320" className={`fractal-waves ${behind ? 'fractal-waves--behind' : ''} ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-core`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#86dbfa" stopOpacity="0.34" />
          <stop offset="40%" stopColor="#b9a0ff" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#6ce8ba" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-line`} x1="40" y1="20" x2="280" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c9b4ff" />
          <stop offset="50%" stopColor="#9fd8ff" />
          <stop offset="100%" stopColor="#6ce8ba" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="160" r="160" fill={`url(#${id}-core)`} />
      <g fill="none" stroke={`url(#${id}-line)`}>
        {paths.map((p, i) => (
          <path key={i} d={p.d} strokeOpacity={p.o} strokeWidth={p.w} />
        ))}
      </g>
      {!behind && <path
        d="M160 128 L187.7 144 L187.7 176 L160 192 L132.3 176 L132.3 144 Z"
        fill="var(--player-bg)"
        stroke="#6ce8ba"
        strokeOpacity="0.7"
        strokeWidth="0.8"
      />}
    </svg>
  )
}

/* ── Arcada em 4 quadrantes ─────────────────────────────────────────── */

type Tooth = {x: number; y: number; w: number; h: number; rot: number}

/** Dentes de uma meia-arcada (8), do incisivo central ao terceiro molar, ao longo de uma elipse. */
function halfArch(upper: boolean, side: -1 | 1): Tooth[] {
  const cx = 100, cy = upper ? 108 : 132
  const rx = 62, ry = 84
  const widths = [11, 9.5, 10, 10, 10.5, 13.5, 13, 12.5]
  const out: Tooth[] = []
  let a = 0.07
  for (let i = 0; i < 8; i++) {
    const w = widths[i]
    const angle = a + (w / 2) / 72
    const x = cx + side * rx * Math.sin(angle)
    const y = upper ? cy - ry * Math.cos(angle) : cy + ry * Math.cos(angle)
    const rot = (side * angle * 180) / Math.PI * (upper ? 1 : -1)
    out.push({x, y, w, h: i < 3 ? 12 : 13.5, rot})
    a += (w + 1.6) / 72
  }
  return out
}

const QUADRANT_TEETH: Record<QuadrantId, Tooth[]> = {
  1: halfArch(true, -1),
  2: halfArch(true, 1),
  3: halfArch(false, 1),
  4: halfArch(false, -1),
}

/**
 * Diagrama arquitetônico da arcada dentária (vista oclusal), dividido nos 4 quadrantes da
 * numeração odontológica: 1 superior direito e 4 inferior direito ficam à esquerda de quem
 * olha (como na ficha do dentista). Só o quadrante atual recebe o destaque; tocar num quadrante
 * pula para ele.
 */
export function ArchDiagram({active, onSelect, className = ''}: {active: QuadrantId | 0; onSelect?: (q: QuadrantId) => void; className?: string}) {
  const names: Record<QuadrantId, string> = {1: 'Superior direito', 2: 'Superior esquerdo', 3: 'Inferior esquerdo', 4: 'Inferior direito'}
  const hit: Record<QuadrantId, string> = {
    1: 'M100 120 L100 8 L22 8 L22 120 Z',
    2: 'M100 120 L100 8 L178 8 L178 120 Z',
    3: 'M100 120 L100 232 L178 232 L178 120 Z',
    4: 'M100 120 L100 232 L22 232 L22 120 Z',
  }
  return (
    <svg viewBox="0 0 200 240" className={className} role="group" aria-label="Arcada dentária em quatro quadrantes">
      {([1, 2, 3, 4] as QuadrantId[]).map(q => {
        const on = active === q
        return (
          <g
            key={q}
            className="arch-quadrant"
            role="button"
            tabIndex={onSelect ? 0 : -1}
            aria-label={`Quadrante ${q}: ${names[q]}`}
            aria-pressed={on}
            onClick={() => onSelect?.(q)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(q) } }}
            style={{cursor: onSelect ? 'pointer' : undefined, outline: 'none'}}
          >
            <path d={hit[q]} fill={on ? 'var(--tone-green-soft)' : 'transparent'} opacity={on ? 1 : 0} />
            {QUADRANT_TEETH[q].map((t, i) => (
              <rect
                key={i}
                x={t.x - t.w / 2}
                y={t.y - t.h / 2}
                width={t.w}
                height={t.h}
                rx={i < 3 ? 4 : 3.4}
                transform={`rotate(${t.rot} ${t.x} ${t.y})`}
                fill={on ? 'var(--surface)' : 'var(--surface)'}
                stroke={on ? 'var(--tone-green)' : 'color-mix(in srgb, var(--muted) 45%, var(--border))'}
                strokeWidth={on ? 1.3 : 0.8}
              />
            ))}
          </g>
        )
      })}
      <g stroke="var(--border)" strokeWidth="1">
        <line x1="100" y1="10" x2="100" y2="230" />
        <line x1="18" y1="120" x2="182" y2="120" />
      </g>
      <g fill="var(--muted)" style={{fontFamily: 'var(--font-sans)', fontSize: 8, letterSpacing: '0.12em'}} textAnchor="middle">
        <text x="40" y="20">1</text>
        <text x="160" y="20">2</text>
        <text x="160" y="226">3</text>
        <text x="40" y="226">4</text>
      </g>
    </svg>
  )
}

/* ── Anel do timer ──────────────────────────────────────────────────── */

/** Anel circular ultrafino: trilho em cinza, progresso em gradiente lilás → verde e anel interno em carvão. */
export function RingTimer({progress, children, size = 220}: {progress: number; children?: React.ReactNode; size?: number}) {
  const id = useId().replace(/:/g, '')
  const r = 100
  const c = 2 * Math.PI * r
  const inner = 88
  const ci = 2 * Math.PI * inner
  return (
    <div className="relative grid place-items-center" style={{width: size, height: size}}>
      <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-ring`} x1="10" y1="10" x2="210" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--tone-lilac)" />
            <stop offset="100%" stopColor="var(--tone-green)" />
          </linearGradient>
        </defs>
        <circle cx="110" cy="110" r={r} fill="none" stroke="var(--border)" strokeWidth="2" />
        <circle
          cx="110" cy="110" r={r} fill="none" stroke={`url(#${id}-ring)`} strokeWidth="3" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - progress)}
          style={{transition: 'stroke-dashoffset 0.06s linear'}}
        />
        <circle cx="110" cy="110" r={inner} fill="none" stroke="color-mix(in srgb, var(--border) 70%, transparent)" strokeWidth="1" />
        <circle
          cx="110" cy="110" r={inner} fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round"
          strokeDasharray={ci} strokeDashoffset={ci * (1 - ((progress * 4) % 1 || (progress >= 1 ? 1 : 0)))}
          style={{transition: 'stroke-dashoffset 0.06s linear'}}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}
