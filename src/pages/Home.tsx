import {useEffect, useMemo, useState} from 'react'
import {Link, useSearchParams} from 'react-router'
import {CalendarDays, CalendarPlus, ClipboardCheck, Eye, Sparkles, Users} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {ClinicHeroBrand} from '../components/ClinicBrand.tsx'
import {HomeChromeActions, InstallPromptModal} from '../components/PwaChrome.tsx'
import {ClipboardIcon, GuideGlyph, PracticeGlyph, Toothbrush, WavesIcon} from '../components/icons.tsx'
import {buttonClass, NavCard, STROKE, WhatsGlyph} from '../components/ui.tsx'
import {agendaUrl, MESSAGES, whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {clinicHasAbout, clinicHasModule} from '../data/clinics.ts'
import {PHASES, procedures} from '../data/postOp.ts'
import {findPractice} from '../data/practices.ts'
import {buildIcs, downloadIcs} from '../lib/ics.ts'
import {readJSON} from '../lib/storage.ts'
import {
  clearSavedPlan,
  decodePlanParams,
  findHygieneOption,
  formatReturnDate,
  hygienePath,
  loadSavedPlan,
  savePlan,
  type CarePlan,
} from '../lib/plan.ts'

export default function Home() {
  const {clinic, base} = useClinic()
  const [params, setParams] = useSearchParams()
  const isPreview = params.get('preview') === '1'
  const urlPlan = useMemo(() => decodePlanParams(params), [params])
  const [savedPlan, setSavedPlan] = useState<CarePlan | null>(() => loadSavedPlan(clinic.slug))
  const [confirmClear, setConfirmClear] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)

  useEffect(() => {
    setSavedPlan(loadSavedPlan(clinic.slug))
    setConfirmClear(false)
  }, [clinic.slug])

  useEffect(() => {
    if (urlPlan && !isPreview) {
      savePlan(clinic.slug, urlPlan)
      setSavedPlan(loadSavedPlan(clinic.slug))
    }
  }, [clinic.slug, isPreview, urlPlan])

  useEffect(() => {
    if (!confirmClear) return
    const timer = setTimeout(() => setConfirmClear(false), 4500)
    return () => clearTimeout(timer)
  }, [confirmClear])

  const activePlan = isPreview ? urlPlan : (urlPlan ?? savedPlan)
  const showPosOp = clinicHasModule(clinic, 'posOp')
  const showAlivio = clinicHasModule(clinic, 'alivio')
  const showHigiene = clinicHasModule(clinic, 'higiene')
  const showPrimeira = clinicHasModule(clinic, 'primeiraConsulta')
  const showAbout = clinicHasAbout(clinic)

  const handleClearPlan = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    clearSavedPlan(clinic.slug)
    setSavedPlan(null)
    setConfirmClear(false)
    if (urlPlan) setParams({}, {replace: true})
  }

  return (
    <main className="flex flex-1 flex-col">
      {isPreview && (
        <div className="safe-top sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-accent/40 bg-accent-soft px-4 py-2 text-[0.78rem] text-ink">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <Eye className="size-4 shrink-0 text-accent-strong" strokeWidth={STROKE} />
            <span className="truncate">Pré-visualização do paciente</span>
          </span>
          <Link to={`${base}/clinica`} className="shrink-0 font-semibold text-accent-strong underline underline-offset-2">
            Voltar ao painel
          </Link>
        </div>
      )}

      <section className="safe-top relative flex flex-col items-center px-6 pt-6 text-center">
        <div className="hero-aurora" aria-hidden="true" />
        {!isPreview && <HomeChromeActions onOpenInstall={() => setInstallOpen(true)} />}
        <ClinicHeroBrand clinic={clinic} memberId={activePlan?.dentistaId} />
        <h1 className="rise-in rise-in-2 relative mt-6 font-serif text-[2.6rem] leading-[1.05] font-normal text-ink">
          {activePlan ? (activePlan.titulo || 'Seu Roteiro de Cuidados') : (clinic.headline ?? 'Cuidado Diário')}
        </h1>
        <p className="rise-in rise-in-2 relative mt-2 text-[0.92rem] text-muted">
          {activePlan ? `Preparado por ${clinic.nome}` : 'Acompanhamento e bem-estar clínico'}
        </p>
      </section>

      {activePlan ? (
        <PlanContent
          clinic={clinic}
          base={base}
          plan={activePlan}
          showPosOp={showPosOp}
          showAlivio={showAlivio}
          showHigiene={showHigiene}
          showPrimeira={showPrimeira}
          showAbout={showAbout}
        />
      ) : (
        <nav aria-label="Seções" className="relative mt-7 flex flex-col gap-3 px-5">
          {showPosOp && (
            <NavCard className="rise-in rise-in-2" tone="green" to={`${base}/pos-op`} icon={ClipboardIcon} title="Guia Pós-Op" description="Orientações e cuidados pós-procedimento" />
          )}
          {showAlivio && (
            <NavCard className="rise-in rise-in-3" tone="lilac" to={`${base}/alivio`} icon={WavesIcon} title="Alívio Somático" description="Pausas de descompressão mandibular e calma" />
          )}
          {showHigiene && (
            <NavCard className="rise-in rise-in-4" tone="aqua" to={`${base}/higiene`} icon={Toothbrush} title="Higiene & Placa" description="Timer guiado e cuidados com placas e alinhadores" />
          )}
          {showPrimeira && (
            <NavCard className="rise-in rise-in-4" tone="accent" to={`${base}/primeira-consulta`} icon={ClipboardCheck} title="Primeira Consulta" description="O que levar, como chegar e pausa pré-consulta" />
          )}
          {showAbout && (
            <NavCard className="rise-in rise-in-4" tone="accent" to={`${base}/sobre`} icon={Users} title="Equipe & Serviços" description="Conheça nossas dentistas, tratamentos e horários" />
          )}
        </nav>
      )}

      <div className="flex-1" />

      <footer className="safe-bottom sticky bottom-0 mt-8 border-t border-line bg-bg/92 px-5 pt-4 backdrop-blur-md">
        <div className="grid grid-cols-2 gap-3">
          <a
            href={agendaUrl(clinic)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'agenda', `${base}`)}
            className={buttonClass.outline}
          >
            <CalendarDays className="size-[18px] shrink-0 text-[var(--tone-green)]" strokeWidth={STROKE + 0.15} />
            Agendar Retorno
          </a>
          <a
            href={whatsappUrl(clinic, MESSAGES.home(clinic))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'whatsapp', `${base}`)}
            className={buttonClass.whatsapp}
          >
            <WhatsGlyph className="size-[18px] shrink-0" />
            WhatsApp
          </a>
        </div>
        <div className="mt-2 flex items-center justify-center text-[0.72rem] text-muted">
          {activePlan && !isPreview ? (
            <button
              type="button"
              onClick={handleClearPlan}
              className={`inline-flex min-h-9 items-center px-2 underline-offset-4 hover:underline ${confirmClear ? 'font-medium text-accent-strong' : 'hover:text-ink'}`}
            >
              {confirmClear ? 'Confirmar limpeza?' : 'Limpar roteiro'}
            </button>
          ) : (
            <span className="inline-flex min-h-8 items-center opacity-80">via OdontoGuia</span>
          )}
        </div>
      </footer>

      <InstallPromptModal
        clinic={clinic}
        isPreview={isPreview}
        forceOpen={installOpen}
        onCloseForce={() => setInstallOpen(false)}
      />
    </main>
  )
}

function PlanContent({
  clinic,
  base,
  plan,
  showPosOp,
  showAlivio,
  showHigiene,
  showPrimeira,
  showAbout,
}: {
  clinic: ReturnType<typeof useClinic>['clinic']
  base: string
  plan: CarePlan
  showPosOp: boolean
  showAlivio: boolean
  showHigiene: boolean
  showPrimeira: boolean
  showAbout: boolean
}) {
  const ret = useMemo(
    () => (plan.retornoData ? formatReturnDate(plan.retornoData, plan.retornoHora) : null),
    [plan.retornoData, plan.retornoHora],
  )

  const posOpProgress = useMemo(() => {
    if (!plan.posOp || !showPosOp) return null
    const proc = procedures[plan.posOp.proc]
    const phase = proc.fases[plan.posOp.fase]
    const phaseLabel = PHASES.find(f => f.id === plan.posOp!.fase)?.rotulo ?? plan.posOp.fase
    const checked = readJSON<string[]>(`posop.${clinic.slug}.${plan.posOp.proc}.${plan.posOp.fase}`, [])
    const done = phase.itens.filter(i => checked.includes(i.id)).length
    return {
      title: `Pós-Op · ${proc.rotulo}`,
      description: `${phaseLabel} · ${done}/${phase.itens.length} cuidados marcados`,
      to: `${base}/pos-op?proc=${plan.posOp.proc}&fase=${plan.posOp.fase}`,
    }
  }, [base, clinic.slug, plan.posOp, showPosOp])

  const addReturnToCalendar = () => {
    if (!ret) return
    const titulo = `Retorno odontológico · ${clinic.nome}`
    downloadIcs(`retorno-${clinic.slug}.ics`, buildIcs({titulo, data: ret.date, hora: ret.time, clinic}))
    track(clinic.slug, 'ics', base)
  }

  const hasCards =
    Boolean(posOpProgress) ||
    (showAlivio && plan.alivio.length > 0) ||
    (showHigiene && plan.higiene.length > 0) ||
    Boolean(plan.primeiraConsulta)

  const exploreCount = [showPosOp, showAlivio, showHigiene].filter(Boolean).length

  return (
    <div className="relative mt-6 flex flex-col gap-3 px-5">
      {plan.nota && (
        <aside className="rise-in rise-in-2 rounded-2xl border border-alert-line/80 bg-alert-bg/75 px-4 py-3.5 text-[0.86rem] leading-relaxed text-alert-ink">
          <p className="mb-0.5 flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-alert-ink/80 uppercase">
            <Sparkles className="size-3.5" strokeWidth={STROKE} />
            Recado da clínica
          </p>
          <p>{plan.nota}</p>
        </aside>
      )}

      {ret && (
        <section className="rise-in rise-in-2 rounded-2xl border border-accent/45 bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-accent-strong uppercase">Seu retorno</p>
              <p className="mt-1 font-serif text-[1.6rem] leading-tight text-ink">
                {ret.formatted}
                {ret.time ? <span className="text-[1.25rem] text-muted"> · {ret.time}</span> : null}
              </p>
              <p className="text-[0.8rem] text-muted capitalize">{ret.weekday}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.72rem] font-medium tabular ${ret.isPast ? 'bg-line/70 text-muted' : 'bg-accent-soft text-accent-strong'}`}>
              {ret.relative}
            </span>
          </div>
          <button type="button" onClick={addReturnToCalendar} className={`${buttonClass.outline} mt-3 w-full`}>
            <CalendarPlus className="size-[18px] text-accent-strong" strokeWidth={STROKE} />
            Adicionar ao calendário
          </button>
        </section>
      )}

      {hasCards && (
        <nav aria-label="Cuidados indicados" className="mt-1 flex flex-col gap-3">
          <p className="eyebrow text-center text-muted">Recomendados para você</p>

          {posOpProgress && (
            <NavCard
              className="rise-in rise-in-2"
              tone="green"
              to={posOpProgress.to}
              icon={ClipboardIcon}
              title={posOpProgress.title}
              description={posOpProgress.description}
            />
          )}

          {showAlivio && plan.alivio.map(id => {
            const p = findPractice(id)
            if (!p) return null
            const duration = p.configuravel ? `${p.configuravel.min}–${p.configuravel.max} min` : `${p.minutos} min`
            return (
              <NavCard
                key={p.id}
                className="rise-in rise-in-3"
                tone="lilac"
                to={`${base}/alivio?play=${p.id}`}
                icon={({className}: {className?: string}) => <PracticeGlyph icon={p.icone} className={className} />}
                title={p.titulo}
                description={`${duration} · ${p.resumo}`}
              />
            )
          })}

          {showHigiene && plan.higiene.map(id => {
            const opt = findHygieneOption(id)
            if (!opt) return null
            return (
              <NavCard
                key={opt.id}
                className="rise-in rise-in-4"
                tone="aqua"
                to={hygienePath(base, opt.id)}
                icon={({className}: {className?: string}) => <GuideGlyph icon={opt.icone} className={className} />}
                title={opt.titulo}
                description={opt.resumo}
              />
            )
          })}

          {plan.primeiraConsulta && (
            <NavCard
              className="rise-in rise-in-4"
              tone="green"
              to={`${base}/primeira-consulta`}
              icon={ClipboardCheck}
              title="Primeira Consulta"
              description="O que levar, como chegar e pausa pré-consulta"
            />
          )}
        </nav>
      )}

      {exploreCount > 0 && (
        <section className="mt-4">
          <p className="eyebrow mb-2.5 text-center text-muted">Explorar todo o portal</p>
          <div className="grid gap-2" style={{gridTemplateColumns: `repeat(${exploreCount}, minmax(0, 1fr))`}}>
            {showPosOp && <ExploreTile to={`${base}/pos-op`} icon={ClipboardIcon} label="Pós-Op" tone="green" />}
            {showAlivio && <ExploreTile to={`${base}/alivio`} icon={WavesIcon} label="Alívio" tone="lilac" />}
            {showHigiene && <ExploreTile to={`${base}/higiene`} icon={Toothbrush} label="Higiene" tone="aqua" />}
          </div>
        </section>
      )}

      {(showAbout || (showPrimeira && !plan.primeiraConsulta)) && (
        <div className="mt-1 flex flex-col gap-3">
          {showPrimeira && !plan.primeiraConsulta && (
            <NavCard tone="accent" to={`${base}/primeira-consulta`} icon={ClipboardCheck} title="Primeira Consulta" description="O que levar, como chegar e pausa pré-consulta" />
          )}
          {showAbout && (
            <NavCard tone="accent" to={`${base}/sobre`} icon={Users} title="Equipe & Serviços" description="Conheça nossas dentistas, tratamentos e horários" />
          )}
        </div>
      )}
    </div>
  )
}

function ExploreTile({to, icon: Icon, label, tone}: {to: string; icon: (p: {className?: string; strokeWidth?: number}) => React.ReactNode; label: string; tone: 'green' | 'lilac' | 'aqua'}) {
  const vars = {'--tone': `var(--tone-${tone})`, '--tone-soft': `var(--tone-${tone}-soft)`} as React.CSSProperties
  return (
    <Link
      to={to}
      style={vars}
      className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-3 text-center transition-colors hover:border-[color-mix(in_srgb,var(--tone)_45%,var(--border))]"
    >
      <span className="grid size-8 place-items-center rounded-xl bg-[var(--tone-soft)] text-[var(--tone)]">
        <Icon className="size-4" strokeWidth={STROKE + 0.15} />
      </span>
      <span className="text-[0.76rem] font-medium text-ink">{label}</span>
    </Link>
  )
}
