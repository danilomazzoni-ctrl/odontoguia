import {ChevronDown, ChevronLeft, ChevronRight, X, Check, type LucideIcon} from 'lucide-react'
import {useEffect, useId, useRef, useState, type ReactNode} from 'react'
import {Link, useNavigate} from 'react-router'

export const STROKE = 1.35

/* ── Cabeçalho minimalista ──────────────────────────────────────────── */

export function Header({title, back, close, right, serif = true}: {title: string; back?: string; close?: string; right?: ReactNode; serif?: boolean}) {
  const navigate = useNavigate()
  const goBack = (to: string) => {
    // Volta no histórico quando veio de dentro do portal; senão, vai para a rota indicada.
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(to)
  }
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-line/70 bg-bg/90 backdrop-blur-md">
      <div className="flex h-14 items-center px-2">
        <div className="w-12">
          {back && (
            <button onClick={() => goBack(back)} className="grid size-11 place-items-center rounded-full text-ink hover:bg-accent-soft/60" aria-label="Voltar">
              <ChevronLeft strokeWidth={STROKE} className="size-6" />
            </button>
          )}
        </div>
        <h1 className={`flex-1 truncate text-center ${serif ? 'font-serif text-[1.6rem] leading-none font-medium' : 'text-base font-semibold'} text-ink`}>{title}</h1>
        <div className="flex w-12 justify-end">
          {right}
          {close && (
            <button onClick={() => goBack(close)} className="grid size-11 place-items-center rounded-full text-ink hover:bg-accent-soft/60" aria-label="Fechar">
              <X strokeWidth={STROKE} className="size-5" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

/* ── Card de navegação da Home ──────────────────────────────────────── */

export type Tone = 'green' | 'lilac' | 'aqua' | 'accent'

export function NavCard({to, icon: Icon, title, description, tone = 'green', className = ''}: {to: string; icon: LucideIcon | ((p: {className?: string}) => ReactNode); title: string; description: string; tone?: Tone; className?: string}) {
  const vars = (
    tone === 'accent'
      ? {'--tone': 'var(--accent-strong)', '--tone-soft': 'var(--accent-soft)'}
      : {'--tone': `var(--tone-${tone})`, '--tone-soft': `var(--tone-${tone}-soft)`}
  ) as React.CSSProperties
  return (
    <Link
      to={to}
      style={vars}
      className={`nav-card group flex min-h-[88px] items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-4 transition-[border-color,transform,box-shadow] duration-500 ease-calm hover:border-[color-mix(in_srgb,var(--tone)_45%,var(--border))] hover:shadow-[0_12px_30px_-22px_var(--tone)] active:scale-[0.995] ${className}`}
    >
      <span className="nav-card-icon grid size-[52px] shrink-0 place-items-center rounded-2xl bg-[var(--tone-soft)] text-[var(--tone)] ring-1 ring-[color-mix(in_srgb,var(--tone)_14%,transparent)] transition-transform duration-500 ease-calm group-hover:scale-[1.04]">
        <Icon className="size-7" strokeWidth={STROKE + 0.15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[1.02rem] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-[0.82rem] leading-snug text-muted">{description}</span>
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-[color-mix(in_srgb,var(--tone)_55%,var(--muted))] transition-transform duration-500 ease-calm group-hover:translate-x-0.5" strokeWidth={STROKE} />
    </Link>
  )
}

/* ── Seletor segmentado (abas) ──────────────────────────────────────── */

export function Segmented<T extends string>({options, value, onChange, label, size = 'md'}: {options: {id: T; label: string}[]; value: T; onChange: (v: T) => void; label: string; size?: 'md' | 'sm'}) {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({left: false, right: false})
  const measure = () => {
    const el = ref.current
    if (!el) return
    setEdge({left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4})
  }
  // Mantém a aba ativa visível quando há mais abas que espaço (ex.: 4 procedimentos).
  useEffect(() => {
    const el = ref.current
    const active = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (el && active) el.scrollTo({left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2, behavior: 'smooth'})
    measure()
  }, [value])
  const mask = edge.left || edge.right
    ? `linear-gradient(to right, ${edge.left ? 'transparent, black 28px' : 'black, black'}, ${edge.right ? 'black calc(100% - 28px), transparent' : 'black'})`
    : undefined
  return (
    <div className="rounded-full border border-line bg-surface p-1">
      <div
        ref={ref}
        role="tablist"
        aria-label={label}
        onScroll={measure}
        className="flex gap-1 overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{maskImage: mask, WebkitMaskImage: mask}}
      >
        {options.map(o => {
          const on = o.id === value
          return (
            <button
              key={o.id}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.id)}
              className={`min-h-11 shrink-0 grow rounded-full px-3.5 ${size === 'sm' ? 'text-[0.8rem]' : 'text-[0.86rem]'} font-medium whitespace-nowrap transition-colors duration-300 ${on ? 'bg-primary text-on-primary' : 'text-muted hover:text-ink'}`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ── Abas de largura fixa com indicador deslizante ──────────────────── */

export function Tabs<T extends string>({options, value, onChange, label}: {options: {id: T; label: string}[]; value: T; onChange: (v: T) => void; label: string}) {
  const index = Math.max(0, options.findIndex(o => o.id === value))
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = (index + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length
    onChange(options[next].id)
  }
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className="tabs-shell relative grid rounded-2xl border border-line bg-surface p-1" style={{gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`}}>
      <span
        aria-hidden="true"
        className="tabs-ind absolute top-1 bottom-1 left-1 rounded-xl bg-primary"
        style={{width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)`}}
      />
      {options.map(o => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            role="tab"
            type="button"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            className={`relative z-[1] min-h-10 rounded-xl px-2 text-[0.8rem] font-semibold whitespace-nowrap transition-colors duration-300 ${on ? 'text-on-primary' : 'text-muted hover:text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ── Chips (linha do tempo) ─────────────────────────────────────────── */

export function Chips<T extends string>({options, value, onChange, label}: {options: {id: T; rotulo: string}[]; value: T; onChange: (v: T) => void; label: string}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map(o => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`min-h-11 flex-1 rounded-full border text-[0.86rem] font-medium tabular transition-colors duration-300 ${on ? 'border-accent bg-accent text-white' : 'border-line bg-surface text-muted hover:text-ink'}`}
          >
            {o.rotulo}
          </button>
        )
      })}
    </div>
  )
}

/* ── Item de checklist ──────────────────────────────────────────────── */

export function CheckItem({checked, onToggle, title, detail, framed = true}: {checked: boolean; onToggle: () => void; title: string; detail?: string; framed?: boolean}) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={`flex w-full items-start gap-3 text-left transition-colors duration-300 ${framed ? 'min-h-14 rounded-2xl border border-line bg-surface px-4 py-3.5 hover:border-accent/50' : 'min-h-11 py-2'}`}
    >
      <span className="check-box mt-0.5" data-checked={checked}>
        {checked && <Check className="size-3.5" strokeWidth={2.2} />}
      </span>
      <span className="min-w-0">
        <span className={`block text-[0.92rem] font-medium leading-snug ${checked ? 'text-muted' : 'text-ink'}`}>{title}</span>
        {detail && <span className="mt-0.5 block text-[0.8rem] leading-snug text-muted">{detail}</span>}
      </span>
    </button>
  )
}

/* ── Acordeão minimalista ───────────────────────────────────────────── */

export function Accordion({title, icon, open, onToggle, children, meta}: {title: string; icon?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode; meta?: ReactNode}) {
  const id = useId()
  return (
    <section className={`rounded-2xl border bg-surface transition-colors duration-500 ${open ? 'border-accent/70' : 'border-line'}`}>
      <button onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-16 w-full items-center gap-3 px-4 text-left">
        {icon && <span className="grid size-9 shrink-0 place-items-center text-accent">{icon}</span>}
        <span className="flex-1 text-[0.98rem] font-medium text-ink">{title}</span>
        {meta}
        <ChevronDown strokeWidth={STROKE} className={`size-5 text-muted transition-transform duration-500 ease-calm ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} className="accordion-body" data-open={open}>
        <div>
          <div className="px-4 pb-4">{children}</div>
        </div>
      </div>
    </section>
  )
}

/* ── Aviso institucional ────────────────────────────────────────────── */

export function Disclaimer({className = ''}: {className?: string}) {
  return (
    <p className={`px-6 text-center text-[0.72rem] leading-relaxed text-muted ${className}`}>
      Este conteúdo apoia o acompanhamento do seu dentista e não substitui avaliação clínica presencial.
    </p>
  )
}

/* ── Botões ─────────────────────────────────────────────────────────── */

const base = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-3.5 [&>svg]:shrink-0 text-[0.9rem] font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-300 active:scale-[0.99] disabled:opacity-50'

export const buttonClass = {
  primary: `${base} btn-primary bg-primary text-on-primary hover:opacity-95`,
  whatsapp: `${base} btn-wa bg-[#1FA855] text-white hover:bg-[#1A944B] shadow-[0_10px_24px_-16px_rgba(31,168,85,0.65)]`,
  outline: `${base} btn-outline border border-accent/60 bg-surface text-ink hover:border-accent`,
  ghost: `${base} text-ink hover:bg-accent-soft/60`,
}

export function WhatsGlyph({className = ''}: {className?: string}) {
  // Balão de conversa genérico (sem logotipo de terceiros).
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.6-4.4a8.4 8.4 0 1 1 15.4-4.5Z" />
      <path d="M9 9.2c.2 1.6 1.9 3.6 3.6 4.4.7.3 1.2.3 1.6-.1l.6-.7" />
    </svg>
  )
}
