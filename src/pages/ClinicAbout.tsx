import {useMemo, useRef, useState} from 'react'
import {ChevronDown, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {mapsUrl, type Clinic, type ClinicMember, type ClinicPhoto, type ClinicTreatment} from '../data/clinics.ts'
import {whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {buttonClass, Header, Segmented, STROKE, WhatsGlyph} from '../components/ui.tsx'

type Tab = 'equipe' | 'tratamentos' | 'clinica'

/**
 * Página condensada e deslizante de Equipe, Tratamentos e Estrutura da Clínica.
 * Evita rolagem longa para preservar o foco funcional do portal.
 */
export default function ClinicAbout() {
  const {clinic, base} = useClinic()
  const hasTeam = Boolean(clinic.equipe?.length)
  const hasTreatments = Boolean(clinic.tratamentos?.length)
  const hasPhotos = Boolean(clinic.fotos?.length)

  const tabs = useMemo(() => {
    const out: {id: Tab; label: string}[] = []
    if (hasTeam) out.push({id: 'equipe', label: 'Equipe'})
    if (hasTreatments) out.push({id: 'tratamentos', label: 'Tratamentos'})
    if (hasPhotos || clinic.endereco) out.push({id: 'clinica', label: 'A Clínica'})
    return out
  }, [hasTeam, hasTreatments, hasPhotos, clinic.endereco])

  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? 'clinica')
  const maps = mapsUrl(clinic.endereco)
  const scheduleMsg = `Olá, ${clinic.nome}! Gostaria de agendar uma consulta.`

  return (
    <main className="flex flex-1 flex-col">
      <Header title="Equipe & Serviços" back={base} />

      {tabs.length > 1 && (
        <div className="px-5 pt-4">
          <Segmented label="Informações da clínica" value={tab} onChange={setTab} options={tabs} size="sm" />
        </div>
      )}

      <div className="flex-1 pt-4 pb-6">
        {tab === 'equipe' && clinic.equipe && (
          <TeamCarousel clinic={clinic} base={base} members={clinic.equipe} />
        )}
        {tab === 'tratamentos' && clinic.tratamentos && (
          <TreatmentsPanel clinic={clinic} base={base} treatments={clinic.tratamentos} />
        )}
        {tab === 'clinica' && (
          <ClinicPlacePanel clinic={clinic} photos={clinic.fotos ?? []} maps={maps} />
        )}
      </div>

      <footer className="safe-bottom sticky bottom-0 border-t border-line bg-bg/92 px-5 pt-3.5 backdrop-blur-md">
        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <a
            href={whatsappUrl(clinic, scheduleMsg)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'whatsapp', `${base}/sobre`)}
            className={buttonClass.whatsapp}
          >
            <WhatsGlyph className="size-[18px]" />
            Agendar Consulta
          </a>
          <a
            href={maps}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClass.outline} px-4`}
            aria-label="Abrir endereço no Google Maps"
          >
            <MapPin className="size-[18px] text-accent-strong" strokeWidth={STROKE} />
            Maps
          </a>
        </div>
      </footer>
    </main>
  )
}

/* ── Aba Equipe (carrossel horizontal com snap) ─────────────────────── */

function TeamCarousel({clinic, base, members}: {clinic: Clinic; base: string; members: ClinicMember[]}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [expandedId, setExpandedId] = useState<string>('')

  const goTo = (i: number) => {
    const clamped = Math.max(0, Math.min(members.length - 1, i))
    setIndex(clamped)
    const el = scroller.current
    if (!el) return
    const child = el.children[clamped] as HTMLElement | undefined
    if (child) el.scrollTo({left: child.offsetLeft - 20, behavior: 'smooth'})
  }

  const handleScroll = () => {
    const el = scroller.current
    if (!el || !el.clientWidth) return
    const center = el.scrollLeft + el.clientWidth / 2
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement
      const dist = Math.abs(child.offsetLeft + child.offsetWidth / 2 - center)
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    }
    if (best !== index) setIndex(best)
  }

  return (
    <section className="fade-in flex flex-col gap-3">
      {/* Pílulas de acesso rápido */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-5">
        {members.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => goTo(i)}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-[0.78rem] font-medium whitespace-nowrap transition-colors ${
              i === index
                ? 'border-primary bg-primary text-on-primary'
                : 'border-line bg-surface text-muted hover:border-accent hover:text-ink'
            }`}
          >
            {m.nomeCurto}
          </button>
        ))}
      </div>

      {/* Carrossel deslizante */}
      <div
        ref={scroller}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pt-1 pb-2"
      >
        {members.map(m => {
          const open = expandedId === m.id
          const msg = `Olá, ${clinic.nome}! Gostaria de agendar uma consulta com ${m.nomeCurto}.`
          return (
            <article
              key={m.id}
              className="flex w-[calc(100vw-48px)] max-w-[388px] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <div className="flex items-center gap-3.5 p-4 pb-3">
                <img
                  src={m.foto}
                  alt={m.nome}
                  className="size-24 shrink-0 rounded-2xl border border-line object-cover object-top"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-[1.05rem] leading-snug text-primary ${clinic.brandFont === 'rounded' ? 'font-brand font-semibold' : 'font-serif text-[1.2rem] font-medium text-ink'}`}>
                    {m.nome}
                  </p>
                  <span className="mt-1 inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-[0.72rem] font-semibold text-accent-strong tabular">
                    CRO {m.cro}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                {m.destaques.map(d => (
                  <span key={d} className="rounded-full border border-line bg-bg px-2.5 py-0.5 text-[0.71rem] text-muted">
                    {d}
                  </span>
                ))}
              </div>

              <div className="border-t border-line/70 px-4 py-3">
                <p className={`text-[0.82rem] leading-relaxed text-muted ${open ? '' : 'line-clamp-3'}`}>
                  {m.bio}
                </p>
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? '' : m.id)}
                  className="mt-1.5 inline-flex items-center gap-1 text-[0.76rem] font-medium text-accent-strong hover:underline"
                >
                  {open ? 'Recolher currículo' : 'Ver currículo completo'}
                  <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={STROKE} />
                </button>
              </div>

              <div className="mt-auto px-4 pb-4">
                <a
                  href={whatsappUrl(clinic, msg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track(clinic.slug, 'whatsapp', `${base}/sobre`)}
                  className={`${buttonClass.whatsapp} min-h-11 w-full text-[0.84rem]`}
                >
                  <WhatsGlyph className="size-4" />
                  Agendar com {m.nomeCurto}
                </a>
              </div>
            </article>
          )
        })}
      </div>

      {/* Controles de navegação */}
      {members.length > 1 && (
        <div className="flex items-center justify-center gap-4 px-5">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink disabled:opacity-35"
            aria-label="Profissional anterior"
          >
            <ChevronLeft className="size-4" strokeWidth={STROKE} />
          </button>
          <span className="text-[0.76rem] text-muted tabular">
            {index + 1} / {members.length} · deslize para o lado
          </span>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={index === members.length - 1}
            className="grid size-9 place-items-center rounded-full border border-line bg-surface text-ink disabled:opacity-35"
            aria-label="Próxima profissional"
          >
            <ChevronRight className="size-4" strokeWidth={STROKE} />
          </button>
        </div>
      )}
    </section>
  )
}

/* ── Aba Tratamentos (chips + card animado condensado) ──────────────── */

function TreatmentsPanel({clinic, base, treatments}: {clinic: Clinic; base: string; treatments: ClinicTreatment[]}) {
  const [selectedId, setSelectedId] = useState(treatments[0]?.id ?? '')
  const current = treatments.find(t => t.id === selectedId) ?? treatments[0]
  if (!current) return null

  const msg = `Olá, ${clinic.nome}! Gostaria de saber mais e agendar uma avaliação para ${current.titulo}.`

  return (
    <section className="fade-in flex flex-col gap-4 px-5">
      <p className="text-center text-[0.82rem] leading-relaxed text-muted">
        Toque em um tratamento para ver detalhes rápidos e agendar uma avaliação.
      </p>

      <div className="grid grid-cols-2 gap-2">
        {treatments.map(t => {
          const on = t.id === current.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              aria-pressed={on}
              className={`min-h-[62px] rounded-2xl border px-3 py-2.5 text-left transition-all duration-300 ${
                on
                  ? 'border-primary bg-primary text-on-primary shadow-[0_10px_24px_-16px_var(--primary)]'
                  : 'border-line bg-surface text-ink hover:border-accent/60'
              }`}
            >
              <span className={`block text-[0.82rem] leading-snug font-semibold ${clinic.brandFont === 'rounded' ? 'font-brand' : ''}`}>
                {t.titulo}
              </span>
              <span className={`mt-0.5 block truncate text-[0.68rem] ${on ? 'text-on-primary/75' : 'text-muted'}`}>
                {t.resumo}
              </span>
            </button>
          )
        })}
      </div>

      <article key={current.id} className="fade-in rounded-2xl border border-accent/45 bg-surface p-5">
        <p className="eyebrow text-accent-strong">Tratamento</p>
        <h2 className={`mt-1.5 text-[1.45rem] leading-tight text-primary ${clinic.brandFont === 'rounded' ? 'font-brand font-semibold' : 'font-serif font-medium text-ink'}`}>
          {current.titulo}
        </h2>
        <p className="mt-2.5 text-[0.88rem] leading-relaxed text-muted">{current.descricao}</p>
        <a
          href={whatsappUrl(clinic, msg)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track(clinic.slug, 'whatsapp', `${base}/sobre`)}
          className={`${buttonClass.whatsapp} mt-4 min-h-11 w-full text-[0.84rem]`}
        >
          <WhatsGlyph className="size-4" />
          Avaliação pelo WhatsApp
        </a>
      </article>
    </section>
  )
}

/* ── Aba A Clínica (galeria deslizante + horários e Maps) ───────────── */

function ClinicPlacePanel({clinic, photos, maps}: {clinic: Clinic; photos: ClinicPhoto[]; maps: string}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  const goTo = (i: number) => {
    const clamped = Math.max(0, Math.min(photos.length - 1, i))
    setIndex(clamped)
    const el = scroller.current
    if (!el) return
    const child = el.children[clamped] as HTMLElement | undefined
    if (child) el.scrollTo({left: child.offsetLeft - 20, behavior: 'smooth'})
  }

  const handleScroll = () => {
    const el = scroller.current
    if (!el || !el.clientWidth) return
    const center = el.scrollLeft + el.clientWidth / 2
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement
      const dist = Math.abs(child.offsetLeft + child.offsetWidth / 2 - center)
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    }
    if (best !== index) setIndex(best)
  }

  return (
    <section className="fade-in flex flex-col gap-4">
      {photos.length > 0 && (
        <div>
          <div
            ref={scroller}
            onScroll={handleScroll}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2"
          >
            {photos.map(p => (
              <figure
                key={p.src}
                className="w-[74vw] max-w-[310px] shrink-0 snap-center overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <img
                  src={p.src}
                  alt={p.legenda}
                  className="h-[220px] w-full object-cover"
                  loading="lazy"
                />
                <figcaption className="px-3.5 py-2.5 text-[0.78rem] font-medium text-ink">
                  {p.legenda}
                </figcaption>
              </figure>
            ))}
          </div>
          {photos.length > 1 && (
            <div className="mt-1 flex items-center justify-center gap-4 px-5">
              <button
                type="button"
                onClick={() => goTo(index - 1)}
                disabled={index === 0}
                className="grid size-8 place-items-center rounded-full border border-line bg-surface text-ink disabled:opacity-35"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="size-4" strokeWidth={STROKE} />
              </button>
              <span className="text-[0.74rem] text-muted tabular">
                {index + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => goTo(index + 1)}
                disabled={index === photos.length - 1}
                className="grid size-8 place-items-center rounded-full border border-line bg-surface text-ink disabled:opacity-35"
                aria-label="Próxima foto"
              >
                <ChevronRight className="size-4" strokeWidth={STROKE} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mx-5 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 size-4 shrink-0 text-accent-strong" strokeWidth={STROKE} />
          <div className="min-w-0 flex-1">
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-muted uppercase">Endereço</p>
            <p className="mt-0.5 text-[0.9rem] font-medium text-ink">{clinic.endereco}</p>
          </div>
        </div>

        {clinic.horarios && clinic.horarios.length > 0 && (
          <div className="mt-3.5 flex items-start gap-2.5 border-t border-line/70 pt-3.5">
            <Clock className="mt-0.5 size-4 shrink-0 text-accent-strong" strokeWidth={STROKE} />
            <div>
              <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-muted uppercase">Horários</p>
              <ul className="mt-1 space-y-0.5 text-[0.86rem] text-ink tabular">
                {clinic.horarios.map(h => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <a
          href={maps}
          target="_blank"
          rel="noopener noreferrer"
          className={`${buttonClass.outline} mt-4 min-h-11 w-full text-[0.84rem]`}
        >
          <ExternalLink className="size-4 text-accent-strong" strokeWidth={STROKE} />
          Abrir no Google Maps
        </a>
      </div>
    </section>
  )
}
