import {useMemo} from 'react'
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

/** Marca da clínica: logo, se houver, ou o monograma. */
export function ClinicMark({initials, logoUrl, size = 44}: {initials: string; logoUrl?: string; size?: number}) {
  if (logoUrl) return <img src={logoUrl} alt="" width={size} height={size} className="object-contain" style={{width: size, height: size}} />
  return <Monogram initials={initials} size={size} />
}

/* ── Ondas fractais concêntricas ────────────────────────────────────── */

/**
 * Roseta de ondas concêntricas ultrafinas em bronze: cada anel é uma curva fechada com lóbulos
 * que giram um pouco a cada nível, formando o padrão fractal do player. A respiração mexe no
 * tamanho via CSS (--breath, gravado pelo motor a cada quadro).
 */
export function FractalWaves({rings = 34, lobes = 9, className = '', behind = false}: {rings?: number; lobes?: number; className?: string; behind?: boolean}) {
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
      out.push({d: d + 'Z', o: 0.18 + 0.62 * Math.sin(Math.PI * Math.pow(k, 0.85)), w: 0.55 + 0.35 * (1 - k)})
    }
    return out
  }, [rings, lobes])
  return (
    <svg viewBox="0 0 320 320" className={`fractal-waves ${behind ? 'fractal-waves--behind' : ''} ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="fw-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="45%" stopColor="var(--accent)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="160" r="160" fill="url(#fw-core)" />
      <g fill="none" stroke="var(--accent)">
        {paths.map((p, i) => (
          <path key={i} d={p.d} strokeOpacity={p.o} strokeWidth={p.w} />
        ))}
      </g>
      {!behind && <path
        d="M160 128 L187.7 144 L187.7 176 L160 192 L132.3 176 L132.3 144 Z"
        fill="var(--player-bg)"
        stroke="var(--accent)"
        strokeOpacity="0.5"
        strokeWidth="0.7"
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
            <path d={hit[q]} fill={on ? 'var(--accent-soft)' : 'transparent'} opacity={on ? 0.9 : 0} />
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
                stroke={on ? 'var(--accent)' : 'color-mix(in srgb, var(--muted) 45%, var(--border))'}
                strokeWidth={on ? 1.1 : 0.8}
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

/** Anel circular ultrafino: trilho em cinza, progresso em bronze e anel interno em carvão. */
export function RingTimer({progress, children, size = 220}: {progress: number; children?: React.ReactNode; size?: number}) {
  const r = 100
  const c = 2 * Math.PI * r
  const inner = 88
  const ci = 2 * Math.PI * inner
  return (
    <div className="relative grid place-items-center" style={{width: size, height: size}}>
      <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="110" cy="110" r={r} fill="none" stroke="var(--border)" strokeWidth="2" />
        <circle
          cx="110" cy="110" r={r} fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round"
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
