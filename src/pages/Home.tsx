import {useEffect, useMemo, useState} from 'react'
import {Link, useSearchParams} from 'react-router'
import {CalendarDays, CalendarPlus, ChevronRight, ClipboardCheck, Eye, Sparkles, Users} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {ClinicHeroBrand} from '../components/ClinicBrand.tsx'
import {FirstOpenSplash, shouldShowSplash} from '../components/FirstOpenSplash.tsx'
import {HomeChromeActions, InstallPromptModal} from '../components/PwaChrome.tsx'
import {HeroMark} from '../components/svg.tsx'
import {greetingFor, openStatus} from '../lib/hours.ts'
import {ClipboardIcon, GuideGlyph, PracticeGlyph, Toothbrush, WavesIcon} from '../components/icons.tsx'
import {buttonClass, NavCard, STROKE, WhatsGlyph} from '../components/ui.tsx'
import {agendaUrl, MESSAGES, whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {clinicCroLine, clinicHasAbout, clinicHasModule, clinicPractices, findClinicMember, type Clinic} from '../data/clinics.ts'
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
  normalizePlan,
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
  const ardosia = clinic.estilo === 'ardosia'
  // Abertura animada só na primeira visita (e nunca na pré-visualização do dentista).
  const [splash, setSplash] = useState<'on' | 'landing' | null>(() => (!isPreview && shouldShowSplash(clinic) ? 'on' : null))

  useEffect(() => {
    setSavedPlan(loadSavedPlan(clinic.slug))
    setConfirmClear(false)
  }, [clinic.slug])

  useEffect(() => {
    if (urlPlan && !isPreview) {
      const before = loadSavedPlan(clinic.slug)
      const isNew = !before || JSON.stringify(normalizePlan(before)) !== JSON.stringify(normalizePlan(urlPlan))
      savePlan(clinic.slug, urlPlan)
      setSavedPlan(loadSavedPlan(clinic.slug))
      // Conta uma vez cada roteiro recebido (rota virtual, sem parâmetros): é o "viram o roteiro".
      if (isNew) track(clinic.slug, 'abertura', `${base}/roteiro`)
    }
  }, [base, clinic.slug, isPreview, urlPlan])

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
    <main className="flex flex-1 flex-col" data-splash={splash ?? undefined}>
      {splash && (
        <FirstOpenSplash clinic={clinic} onLanding={() => setSplash('landing')} onDone={() => setSplash(null)} />
      )}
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

      {ardosia ? (
        <ArdosiaHero
          clinic={clinic}
          plan={activePlan}
          chrome={!isPreview ? <HomeChromeActions onOpenInstall={() => setInstallOpen(true)} /> : null}
        />
      ) : (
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
      )}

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
      ) : ardosia ? (
        <ArdosiaNav
          clinic={clinic}
          base={base}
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

      {ardosia && (
        <p className="relative mt-7 px-8 text-center text-[0.66rem] leading-relaxed text-muted/80">
          {clinicCroLine(clinic, activePlan?.dentistaId)}
        </p>
      )}

      <div className="flex-1" />

      <footer
        className={
          ardosia
            ? 'safe-bottom foot-fade sticky bottom-0 z-10 mt-4 px-5 pt-6'
            : 'safe-bottom sticky bottom-0 mt-8 border-t border-line bg-bg/92 px-5 pt-4 backdrop-blur-md'
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <a
            href={agendaUrl(clinic)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'agenda', `${base}`)}
            className={ardosia ? buttonClass.primary : buttonClass.outline}
          >
            <CalendarDays className={`size-[18px] shrink-0 ${ardosia ? '' : 'text-[var(--tone-green)]'}`} strokeWidth={STROKE + 0.15} />
            {ardosia ? 'Agendar' : 'Agendar Retorno'}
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
        <section className="soft-card rise-in rise-in-2 rounded-2xl border border-accent/45 bg-surface p-4">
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

/* ── Estilo Ardósia: herói com saudação e cartões em grade ──────────── */

function ArdosiaHero({clinic, plan, chrome}: {clinic: Clinic; plan: CarePlan | null; chrome: React.ReactNode}) {
  const greeting = greetingFor()
  const status = useMemo(() => openStatus(clinic), [clinic])
  const signer = findClinicMember(clinic, plan?.dentistaId)
  return (
    <section className="safe-top relative flex flex-col items-center px-6 pt-5 text-center">
      <div className="ard-aurora" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      {chrome}
      <HeroMark size={140} logoUrl={clinic.logoUrl} marca={clinic.marca} />
      <p className="rise-in relative mt-1.5 font-brand text-[1.3rem] leading-tight font-bold text-primary">{clinic.nome}</p>
      <p className="rise-in relative mt-1 text-[0.76rem] font-medium text-muted">{clinic.subtitulo}</p>

      <p className="rise-in rise-in-1 relative mt-6 text-[0.78rem] font-semibold tracking-[0.01em] text-[var(--lilac-ink,var(--accent-strong))]">
        {plan ? `${greeting}! Seu roteiro chegou` : greeting}
      </p>
      <h1 className="rise-in rise-in-1 relative mt-1.5 max-w-[330px] text-[1.62rem] leading-[1.16] font-extrabold tracking-[-0.025em] text-balance text-ink">
        {plan ? (
          plan.titulo || <>Seu roteiro de <span className="ink-gradient">cuidados</span></>
        ) : (
          <>Como podemos <span className="ink-gradient">cuidar</span> de você hoje?</>
        )}
      </h1>
      {plan && (
        <p className="rise-in rise-in-2 relative mt-2 text-[0.82rem] text-muted">
          Preparado por {signer ? signer.nomeCurto : `${clinic.nome}`}
        </p>
      )}
      {status && (
        <p className="rise-in rise-in-2 relative mt-3.5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.72rem] font-medium text-muted">
          <span className="open-dot" data-open={status.open} aria-hidden="true" />
          {status.label}
        </p>
      )}
    </section>
  )
}

type BentoTone = 'mint' | 'lilac' | 'sky' | 'gold'

const BENTO_TONES: Record<BentoTone, React.CSSProperties> = {
  mint: {'--ti': 'var(--tone-green)', '--ts': 'var(--tone-green-soft)'} as React.CSSProperties,
  lilac: {'--ti': 'var(--tone-lilac)', '--ts': 'var(--tone-lilac-soft)'} as React.CSSProperties,
  sky: {'--ti': 'var(--tone-aqua)', '--ts': 'var(--tone-aqua-soft)'} as React.CSSProperties,
  gold: {'--ti': 'var(--gold-ink, var(--accent-strong))', '--ts': 'var(--gold-soft, var(--accent-soft))'} as React.CSSProperties,
}

type IconLike = (p: {className?: string; strokeWidth?: number}) => React.ReactNode

function ArdosiaNav({
  clinic,
  base,
  showPosOp,
  showAlivio,
  showHigiene,
  showPrimeira,
  showAbout,
}: {
  clinic: Clinic
  base: string
  showPosOp: boolean
  showAlivio: boolean
  showHigiene: boolean
  showPrimeira: boolean
  showAbout: boolean
}) {
  const pauseRange = useMemo(() => {
    const list = clinicPractices(clinic)
    const mins = list.map(p => p.configuravel?.min ?? p.minutos)
    const maxs = list.map(p => p.configuravel?.max ?? p.minutos)
    return {min: Math.min(...mins), max: Math.max(...maxs)}
  }, [clinic])

  const halves = [
    showAlivio && {
      key: 'alivio',
      to: `${base}/alivio`,
      icon: WavesIcon as IconLike,
      tone: 'lilac' as BentoTone,
      title: 'Relaxar a mandíbula',
      desc: `Pausas guiadas de ${pauseRange.min} a ${pauseRange.max} min para aliviar a tensão`,
    },
    showHigiene && {
      key: 'higiene',
      to: `${base}/higiene`,
      icon: Toothbrush as IconLike,
      tone: 'sky' as BentoTone,
      title: 'Escovação guiada',
      desc: 'Timer de 2 min, fio dental, placa e alinhadores',
    },
  ].filter(Boolean) as {key: string; to: string; icon: IconLike; tone: BentoTone; title: string; desc: string}[]

  let i = 0
  const delay = () => ({animationDelay: `${0.14 + i++ * 0.06}s`})
  const team = (clinic.equipe ?? []).slice(0, 3)

  return (
    <nav aria-label="Seções" className="relative mt-6 px-5">
      <p className="eyebrow mb-2.5 px-1 text-muted">Para você</p>
      <div className="grid grid-cols-2 gap-2.5">
        {showPosOp && (
          <Link
            to={`${base}/pos-op`}
            style={delay()}
            className="nav-card ard-feature rise-in col-span-2 flex min-h-[86px] items-center gap-3.5 rounded-[22px] px-4 py-4 transition-transform duration-500 ease-calm active:scale-[0.99]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-[15px] bg-[var(--tone-green-soft)] text-[var(--tone-green)]">
              <ClipboardIcon className="size-[24px]" strokeWidth={STROKE + 0.15} />
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block text-[1rem] font-semibold text-ink">Depois do procedimento</span>
              <span className="mt-0.5 block text-[0.79rem] leading-snug text-muted">Cuidados do primeiro dia à recuperação, com checklist</span>
            </span>
            <ChevronRight className="relative size-[18px] shrink-0 text-accent" strokeWidth={STROKE} />
          </Link>
        )}

        {halves.map(h => {
          const Icon = h.icon
          const wide = halves.length === 1
          return (
            <Link
              key={h.key}
              to={h.to}
              style={{...BENTO_TONES[h.tone], ...delay()}}
              className={`nav-card rise-in flex rounded-[22px] border border-line bg-surface transition-transform duration-500 ease-calm active:scale-[0.99] ${
                wide ? 'col-span-2 min-h-[78px] items-center gap-3.5 px-4 py-3.5' : 'min-h-[150px] flex-col items-start gap-3 p-3.5'
              }`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--ts)] text-[var(--ti)]">
                <Icon className="size-[22px]" strokeWidth={STROKE + 0.15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.93rem] leading-tight font-semibold text-ink">{h.title}</span>
                <span className="mt-1 block text-[0.76rem] leading-snug text-muted">{h.desc}</span>
              </span>
            </Link>
          )
        })}

        {showPrimeira && (
          <Link
            to={`${base}/primeira-consulta`}
            style={{...BENTO_TONES.gold, ...delay()}}
            className="nav-card rise-in col-span-2 flex min-h-[78px] items-center gap-3.5 rounded-[22px] border border-line bg-surface px-4 py-3.5 transition-transform duration-500 ease-calm active:scale-[0.99]"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--ts)] text-[var(--ti)]">
              <ClipboardCheck className="size-[22px]" strokeWidth={STROKE + 0.15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.93rem] font-semibold text-ink">Primeira consulta</span>
              <span className="mt-0.5 block text-[0.76rem] leading-snug text-muted">O que levar, como chegar e uma respiração para a espera</span>
            </span>
            <ChevronRight className="size-[18px] shrink-0 text-muted/70" strokeWidth={STROKE} />
          </Link>
        )}

        {showAbout && (
          <Link
            to={`${base}/sobre`}
            style={delay()}
            className="nav-card rise-in col-span-2 flex min-h-[72px] items-center gap-3.5 rounded-[22px] border border-line bg-surface px-4 py-3 transition-transform duration-500 ease-calm active:scale-[0.99]"
          >
            {team.length > 0 ? (
              <span className="flex shrink-0">
                {team.map((m, k) => (
                  <img
                    key={m.id}
                    src={m.foto}
                    alt=""
                    width={38}
                    height={38}
                    loading="lazy"
                    className={`size-[38px] rounded-full border-2 border-surface bg-[var(--lilac-soft,var(--accent-soft))] object-cover ${k ? '-ml-3' : ''}`}
                  />
                ))}
              </span>
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[color-mix(in_srgb,var(--primary)_9%,var(--surface))] text-primary">
                <Users className="size-[22px]" strokeWidth={STROKE + 0.15} />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-[0.93rem] font-semibold text-ink">Conheça a clínica</span>
              <span className="mt-0.5 block text-[0.76rem] leading-snug text-muted">
                {team.length > 0 ? 'Nossas dentistas, tratamentos e fotos' : 'Equipe, tratamentos e horários'}
              </span>
            </span>
            <ChevronRight className="size-[18px] shrink-0 text-muted/70" strokeWidth={STROKE} />
          </Link>
        )}
      </div>
    </nav>
  )
}
