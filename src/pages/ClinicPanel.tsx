import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react'
import {Link} from 'react-router'
import {
  Award,
  BookmarkPlus,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  Eye,
  Flame,
  House,
  Lightbulb,
  Link2,
  LogOut,
  Mail,
  Maximize2,
  MessageCircleHeart,
  Moon,
  PenLine,
  Phone,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Users,
  Wind,
  X,
} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {fetchPatientUsage, remoteAnalytics, track, type PatientUsage} from '../lib/analytics.ts'
import {clinicQuickMessages, messageText, QUICK_GROUPS, type QuickGroup, type QuickIcon, type QuickMessage} from '../data/messages.ts'
import {
  clinicHasModule,
  clinicHygieneIds,
  clinicPractices,
  clinicProcedures,
  findClinicMember,
  type Clinic,
} from '../data/clinics.ts'
import {PHASES, procedures, type PhaseId, type ProcedureId} from '../data/postOp.ts'
import {
  addDaysYmd,
  buildPlanUrl,
  buildPlanWhatsAppMessage,
  careCount,
  daysUntil,
  emptyPlan,
  HYGIENE_OPTIONS,
  isPlanEmpty,
  loadPresets,
  normalizePlan,
  planCodes,
  presetsAreDefault,
  resetPresets,
  savePresets,
  shortDateLabel,
  type CarePlan,
  type PlanPreset,
} from '../lib/plan.ts'
import {
  agoLabel,
  clearSends,
  companionsFor,
  lastQuickSends,
  logSend,
  MINUTES_PER_ORIENTATION,
  quickCounts,
  roteirosThisWeek,
  usageStats,
  type SendChannel,
  type UsageStats,
} from '../lib/envios.ts'
import {greetingFor, workingWeekdays} from '../lib/hours.ts'
import {ClinicAuthGate} from '../components/ClinicBrand.tsx'
import {ClinicMark} from '../components/svg.tsx'
import {QrCode} from '../components/QrCode.tsx'
import {Aligner, ClipboardIcon, Floss, GuideGlyph, PracticeGlyph, Toothbrush, WavesIcon} from '../components/icons.tsx'
import {lockClinic, needsLogin, restoreClinicSession, type ClinicSession, type RestoreResult} from '../lib/clinicAuth.ts'
import {buttonClass, Header, STROKE, Tabs, WhatsGlyph} from '../components/ui.tsx'

type Tab = 'montar' | 'rapido' | 'metricas'

type Toast = {msg: string; action?: {label: string; run: () => void}}
type Notify = (toast: Toast) => void

const DEV_EMAIL = 'danilomazzoni@gmail.com'
const DEV_WHATSAPP = '5514998744998'
const DEV_WHATSAPP_LABEL = '+55 (14) 99874-4998'

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'

/** Compartilhamento nativo do aparelho. Devolve false se o dentista cancelar. */
async function shareNative(title: string, text: string): Promise<boolean> {
  try {
    await navigator.share({title, text})
    return true
  } catch {
    return false
  }
}

/** WhatsApp sem número (o dentista escolhe a conversa) ou para um número digitado na hora. */
function waHref(text: string, phoneDigits?: string) {
  const to = phoneDigits ? (phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`) : ''
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Painel interno da clínica (dentista ou secretária):
 * - Roteiro: modelos prontos + ajuste em 3 passos, com sugestões e barra de envio fixa
 * - Envio rápido: QR da recepção, orientações por momento, busca e prévia da mensagem
 * - Métricas: o uso do próprio painel (local) e, com Supabase, o uso anônimo dos pacientes
 */
export default function ClinicPanel() {
  const {clinic, base} = useClinic()
  const origin = typeof location !== 'undefined' ? location.origin : 'https://odontoguia.app'
  const [auth, setAuth] = useState<RestoreResult | {status: 'checking'}>({status: 'checking'})
  const session: ClinicSession | null = auth.status === 'ok' ? auth.session : null
  const setSession = (next: ClinicSession | null) => setAuth(next ? {status: 'ok', session: next} : {status: 'locked'})
  const [tab, setTab] = useState<Tab>('montar')
  const [sendVersion, setSendVersion] = useState(0)
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // A senha é conferida no servidor: ao abrir, o token salvo é validado de novo.
  useEffect(() => {
    let alive = true
    setAuth({status: 'checking'})
    void restoreClinicSession(clinic).then(result => { if (alive) setAuth(result) })
    return () => { alive = false }
  }, [clinic])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const notify: Notify = next => {
    clearTimeout(toastTimer.current)
    setToast(next)
    toastTimer.current = setTimeout(() => setToast(null), next.action ? 5200 : 2400)
  }

  /** Registra o envio no histórico do aparelho e atualiza saudação, atalhos e métricas. */
  const recordSend = (entry: Parameters<typeof logSend>[0]) => {
    logSend(entry)
    setSendVersion(v => v + 1)
  }

  if (auth.status === 'checking') {
    return (
      <main className="flex flex-1 flex-col">
        <Header title="Painel da clínica" serif={false} back={base || '/'} />
        <p className="flex flex-1 items-center justify-center text-[0.86rem] text-muted" role="status">Verificando acesso…</p>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="flex flex-1 flex-col">
        <Header title="Painel da clínica" serif={false} back={base || '/'} />
        <ClinicAuthGate clinic={clinic} onUnlock={setSession} notice={auth.status === 'locked' ? auth.notice : undefined} />
      </main>
    )
  }

  const handleLock = () => {
    lockClinic(clinic.slug)
    setSession(null)
  }

  const canLock = needsLogin(clinic)

  return (
    <main className="flex flex-1 flex-col">
      <Header
        title="Painel da clínica"
        serif={false}
        back={base || '/'}
        right={
          canLock ? (
            <button
              type="button"
              onClick={handleLock}
              className="grid size-11 place-items-center rounded-full text-muted hover:bg-accent-soft/60 hover:text-ink"
              aria-label="Bloquear painel"
              title="Sair / bloquear"
            >
              <LogOut className="size-4" strokeWidth={STROKE} />
            </button>
          ) : null
        }
      />

      <PanelGreeting clinic={clinic} session={session} sendVersion={sendVersion} />

      <div className="px-5 pt-3.5">
        <Tabs
          label="Seções do painel"
          value={tab}
          onChange={setTab}
          options={[
            {id: 'montar', label: 'Roteiro'},
            {id: 'rapido', label: 'Envio rápido'},
            {id: 'metricas', label: 'Métricas'},
          ]}
        />
      </div>

      {/* Roteiro e Envio rápido ficam montados: trocar de aba não perde o que estava pela metade. */}
      <div hidden={tab !== 'montar'} className="flex flex-1 flex-col">
        <PlanComposer clinic={clinic} base={base} origin={origin} session={session} notify={notify} onSend={recordSend} />
      </div>
      <div hidden={tab !== 'rapido'}>
        <QuickSend clinic={clinic} origin={origin} notify={notify} onSend={recordSend} sendVersion={sendVersion} />
      </div>
      {tab === 'metricas' && (
        <MetricsSection
          clinic={clinic}
          sendVersion={sendVersion}
          onCleared={() => {
            clearSends(clinic.slug)
            setSendVersion(v => v + 1)
            notify({msg: 'Histórico deste aparelho apagado'})
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="toast fixed inset-x-4 bottom-[calc(104px+env(safe-area-inset-bottom))] z-50 mx-auto flex w-fit max-w-[400px] items-center gap-3 rounded-2xl bg-[#1B2236] py-2.5 pr-2.5 pl-4 text-[0.82rem] font-medium text-white shadow-[0_18px_40px_-18px_rgba(27,34,54,0.7)]"
        >
          <Check className="size-4 shrink-0 text-[#9EE6BF]" strokeWidth={2.2} />
          <span className="min-w-0">{toast.msg}</span>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action?.run()
                setToast(null)
              }}
              className="shrink-0 rounded-xl bg-white/12 px-3 py-1.5 text-[0.78rem] font-semibold text-[#F0DCAA] hover:bg-white/20"
            >
              {toast.action.label}
            </button>
          ) : (
            <span className="w-1.5" />
          )}
        </div>
      )}
    </main>
  )
}

/* ── Saudação do painel ─────────────────────────────────────────────── */

function PanelGreeting({clinic, session, sendVersion}: {clinic: Clinic; session: ClinicSession; sendVersion: number}) {
  const member = session.role === 'member' ? findClinicMember(clinic, session.memberId) : undefined
  const who = member?.nomeCurto ?? (clinic.equipe?.length ? 'equipe' : '')
  // sendVersion: recalcula assim que um roteiro sai.
  const week = useMemo(() => roteirosThisWeek(clinic.slug), [clinic.slug, sendVersion])
  return (
    <div className="flex items-center gap-3 px-5 pt-4">
      <ClinicMark initials={clinic.iniciaisMonograma} logoUrl={clinic.logoUrl} marca={clinic.marca} size={46} />
      <div className="min-w-0">
        <p className="truncate text-[1rem] leading-tight font-semibold text-ink">
          {greetingFor()}{who ? `, ${who}` : '!'}
        </p>
        <p className="mt-0.5 truncate text-[0.76rem] text-muted">
          {week > 0 ? (
            <>
              <b className="font-semibold text-[var(--lilac-ink,var(--accent-strong))]">{plural(week, 'roteiro enviado', 'roteiros enviados')}</b> nos últimos 7 dias
            </>
          ) : member || who ? (
            `${clinic.nome} · monte um roteiro em menos de um minuto`
          ) : (
            'Monte e envie um roteiro em menos de um minuto'
          )}
        </p>
      </div>
    </div>
  )
}

/* ── Montador de roteiro ────────────────────────────────────────────── */

const PROC_SHORT: Record<ProcedureId, string> = {
  extracao: 'Extração/siso',
  implante: 'Implante',
  canal: 'Canal',
  gengiva: 'Gengiva',
}

const PHASE_LABEL: Record<PhaseId, string> = {
  '24h': 'Hoje',
  '48-72h': '2 a 3 dias',
  '7d': '1 semana',
}

/** O que costuma acompanhar cada procedimento, enquanto o painel ainda não aprendeu com o dentista. */
const DEFAULT_COMPANIONS: Record<ProcedureId, string[]> = {
  extracao: ['al:antes-de-dormir', 'ret:7', 'nota:Retirada de pontos.'],
  implante: ['al:antes-de-dormir', 'ret:7'],
  canal: ['al:soltar-mandibula', 'ret:7'],
  gengiva: ['hg:escovacao', 'hg:fio-dental', 'ret:30'],
}

const NOTE_CHIPS = [
  {label: 'Retirada de pontos', text: 'Retirada de pontos.'},
  {label: 'Evite alimentos duros', text: 'Evite alimentos duros e muito quentes.'},
  {label: 'Se doer mais, avise', text: 'Se a dor aumentar, fale com a gente.'},
]

const RETURN_OPTIONS = [7, 15, 30]

function presetIcon(preset: PlanPreset): ReactNode {
  const cls = 'size-[18px]'
  if (preset.plan.posOp) return <ClipboardIcon className={cls} strokeWidth={STROKE + 0.15} />
  if (preset.plan.primeiraConsulta) return <CalendarCheck className={cls} strokeWidth={STROKE + 0.15} />
  if (preset.plan.alivio.length) return <WavesIcon className={cls} strokeWidth={STROKE + 0.15} />
  if (preset.plan.higiene.length) return <Toothbrush className={cls} strokeWidth={STROKE + 0.15} />
  return <Sparkles className={cls} strokeWidth={STROKE + 0.15} />
}

/** Conteúdo comparável (sem data, assinatura e carimbo), para saber se o modelo foi alterado. */
const contentKey = (plan: CarePlan) => {
  const {retornoData: _d, retornoHora: _h, dentistaId: _s, savedAt: _t, ...rest} = normalizePlan(plan)
  return JSON.stringify(rest)
}

function PlanComposer({
  clinic,
  base,
  origin,
  session,
  notify,
  onSend,
}: {
  clinic: Clinic
  base: string
  origin: string
  session: ClinicSession
  notify: Notify
  onSend: (entry: Parameters<typeof logSend>[0]) => void
}) {
  const defaultDentistId = session.role === 'member' ? session.memberId : undefined
  const loggedMember = defaultDentistId ? findClinicMember(clinic, defaultDentistId) : undefined
  const freshPlan = (): CarePlan => ({...emptyPlan(), ...(defaultDentistId ? {dentistaId: defaultDentistId} : {})})

  const [presets, setPresets] = useState<PlanPreset[]>(() => loadPresets(clinic.slug))
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const [plan, setPlan] = useState<CarePlan>(freshPlan)
  const [presetForm, setPresetForm] = useState<null | 'new' | 'update'>(null)
  const [presetName, setPresetName] = useState('')
  const [presetDesc, setPresetDesc] = useState('')
  const [customDate, setCustomDate] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const selectedPreset = presets.find(p => p.id === selectedPresetId)
  const presetsChanged = !presetsAreDefault(presets)
  const presetModified = Boolean(selectedPreset && contentKey(selectedPreset.plan) !== contentKey(plan))
  const empty = isPlanEmpty(plan)
  const cares = careCount(plan)
  const showPosOp = clinicHasModule(clinic, 'posOp')
  const showAlivio = clinicHasModule(clinic, 'alivio')
  const showHigiene = clinicHasModule(clinic, 'higiene')
  const showPrimeira = clinicHasModule(clinic, 'primeiraConsulta')
  const allowedProcs = useMemo(() => clinicProcedures(clinic), [clinic])
  const allowedPractices = useMemo(() => clinicPractices(clinic), [clinic])
  const allowedHygiene = useMemo(() => {
    const ids = clinicHygieneIds(clinic)
    return HYGIENE_OPTIONS.filter(o => ids.includes(o.id))
  }, [clinic])

  const planUrl = useMemo(() => buildPlanUrl(plan, clinic, origin), [plan, clinic, origin])
  const planMessage = useMemo(() => buildPlanWhatsAppMessage(plan, clinic, origin), [plan, clinic, origin])
  const previewPath = useMemo(() => buildPlanUrl(plan, clinic, origin, {preview: '1'}).replace(origin, ''), [plan, clinic, origin])
  const returnDays = daysUntil(plan.retornoData)
  const signer = findClinicMember(clinic, plan.dentistaId)

  // Sugestões: primeiro o que o próprio dentista costuma juntar; senão, um ponto de partida.
  const suggestions = useMemo(() => {
    const proc = plan.posOp?.proc
    if (!proc) return {fromHistory: false, items: [] as {code: string; label: string}[]}
    const learned = companionsFor(clinic.slug, proc)
    const codes = learned.length ? learned : DEFAULT_COMPANIONS[proc]
    const items: {code: string; label: string}[] = []
    for (const code of codes) {
      const sep = code.indexOf(':')
      const kind = sep >= 0 ? code.slice(0, sep) : code
      const value = sep >= 0 ? code.slice(sep + 1) : ''
      if (code === 'pc') {
        if (showPrimeira && !plan.primeiraConsulta) items.push({code, label: 'Primeira consulta'})
      } else if (kind === 'al') {
        const p = allowedPractices.find(x => x.id === value)
        if (showAlivio && p && !plan.alivio.includes(value)) items.push({code, label: p.titulo})
      } else if (kind === 'hg') {
        const h = allowedHygiene.find(x => x.id === value)
        if (showHigiene && h && !plan.higiene.includes(value)) items.push({code, label: h.titulo})
      } else if (kind === 'ret') {
        if (!plan.retornoData) items.push({code, label: `Retorno em ${value} dias`})
      } else if (kind === 'nota') {
        if (!plan.nota?.includes(value)) items.push({code, label: value.replace(/\.$/, '')})
      }
    }
    return {fromHistory: learned.length > 0, items: items.slice(0, 4)}
  }, [plan, clinic.slug, allowedPractices, allowedHygiene, showAlivio, showHigiene, showPrimeira])

  const update = (fn: (prev: CarePlan) => CarePlan) => setPlan(prev => fn(prev))

  const applyPreset = (preset: PlanPreset) => {
    setSelectedPresetId(preset.id)
    setCustomDate(false)
    setPresetForm(null)
    setPlan({
      ...preset.plan,
      alivio: [...preset.plan.alivio],
      higiene: [...preset.plan.higiene],
      ...(preset.plan.posOp ? {posOp: {...preset.plan.posOp}} : {}),
      ...(preset.retornoDias ? {retornoData: addDaysYmd(preset.retornoDias)} : {}),
      dentistaId: plan.dentistaId ?? defaultDentistId,
    })
  }

  const setProc = (proc: ProcedureId | null) =>
    update(prev => {
      if (!proc) {
        const {posOp: _, ...rest} = prev
        return rest
      }
      return {...prev, posOp: {proc, fase: prev.posOp?.fase ?? '24h'}}
    })

  const toggle = (key: 'alivio' | 'higiene', id: string) =>
    update(prev => ({...prev, [key]: prev[key].includes(id) ? prev[key].filter(x => x !== id) : [...prev[key], id]}))

  const appendNote = (text: string) =>
    update(prev => {
      const current = prev.nota?.trim() ?? ''
      if (current.includes(text)) return prev
      const next = current ? `${current} ${text}` : text
      return {...prev, nota: next.slice(0, 140)}
    })

  const applySuggestion = (code: string) => {
    const value = code.slice(code.indexOf(':') + 1)
    if (code === 'pc') update(prev => ({...prev, primeiraConsulta: true}))
    else if (code.startsWith('al:')) toggle('alivio', value)
    else if (code.startsWith('hg:')) toggle('higiene', value)
    else if (code.startsWith('ret:')) update(prev => ({...prev, retornoData: addDaysYmd(Number(value))}))
    else if (code.startsWith('nota:')) appendNote(value)
  }

  const setReturnInDays = (days: number | null) => {
    setCustomDate(false)
    update(prev => (days ? {...prev, retornoData: addDaysYmd(days)} : {...prev, retornoData: undefined, retornoHora: undefined}))
  }

  const openPresetForm = (mode: 'new' | 'update') => {
    setPresetForm(mode)
    if (mode === 'update' && selectedPreset) {
      setPresetName(selectedPreset.nome)
      setPresetDesc(selectedPreset.descricao)
    } else {
      setPresetName(plan.titulo ?? '')
      setPresetDesc('')
    }
  }

  const persistPresets = (next: PlanPreset[]) => {
    setPresets(next)
    savePresets(clinic.slug, next)
  }

  const submitPreset = () => {
    const nome = presetName.trim()
    if (!nome) return
    const descricao = presetDesc.trim()
    const retornoDias = returnDays && returnDays > 0 ? returnDays : undefined
    const {retornoData: _d, retornoHora: _h, ...content} = plan
    const cleanPlan: CarePlan = {
      ...content,
      alivio: [...plan.alivio],
      higiene: [...plan.higiene],
      ...(plan.posOp ? {posOp: {...plan.posOp}} : {}),
    }
    if (presetForm === 'update' && selectedPreset) {
      persistPresets(presets.map(p => (p.id === selectedPreset.id ? {...p, nome, descricao, plan: cleanPlan, retornoDias} : p)))
      notify({msg: `Modelo "${nome}" atualizado`})
    } else {
      const id = `custom-${Date.now()}`
      persistPresets([...presets, {id, nome, descricao, plan: cleanPlan, retornoDias, custom: true}])
      setSelectedPresetId(id)
      notify({msg: `Modelo "${nome}" salvo nos roteiros prontos`})
    }
    setPresetForm(null)
  }

  const deleteSelectedPreset = () => {
    if (!selectedPreset) return
    const removed = selectedPreset
    const before = presets
    persistPresets(presets.filter(p => p.id !== removed.id))
    setSelectedPresetId('')
    setPresetForm(null)
    notify({
      msg: `Modelo "${removed.nome}" removido`,
      action: {
        label: 'Desfazer',
        run: () => {
          persistPresets(before)
          setSelectedPresetId(removed.id)
        },
      },
    })
  }

  const restoreDefaultPresets = () => {
    setPresets(resetPresets(clinic.slug))
    setSelectedPresetId('')
    setPresetForm(null)
    notify({msg: 'Modelos padrão restaurados'})
  }

  const clearForm = () => {
    setPlan(freshPlan())
    setSelectedPresetId('')
    setCustomDate(false)
    setNoteOpen(false)
    setMenuOpen(false)
  }

  const register = (canal: SendChannel) => {
    onSend({
      slug: clinic.slug,
      tipo: 'roteiro',
      item: selectedPreset && !presetModified ? selectedPreset.id : 'personalizado',
      nome: selectedPreset ? selectedPreset.nome : 'Roteiro personalizado',
      itens: planCodes(plan),
      canal,
    })
  }

  const afterSend = (msg: string) => notify({msg, action: {label: 'Novo roteiro', run: clearForm}})

  const handleWhatsApp = () => {
    register('whatsapp')
    track(clinic.slug, 'whatsapp', `${base}/clinica`)
    afterSend('Roteiro aberto no WhatsApp')
  }

  const handleCopy = async (what: 'link' | 'msg') => {
    await copyToClipboard(what === 'link' ? planUrl : planMessage)
    register('copiar')
    track(clinic.slug, 'copiar', `${base}/clinica`)
    setMenuOpen(false)
    afterSend(what === 'link' ? 'Link do roteiro copiado' : 'Mensagem copiada')
  }

  const handleShare = async () => {
    setMenuOpen(false)
    if (await shareNative(plan.titulo || 'Seu roteiro de cuidados', planMessage)) {
      register('compartilhar')
      afterSend('Roteiro compartilhado')
    }
  }

  const summaryTitle = empty ? 'Escolha um roteiro pronto' : cares > 0 ? plural(cares, 'cuidado', 'cuidados') : 'Recado e retorno'
  const summaryLine = empty
    ? 'ou marque os cuidados abaixo'
    : [
        plan.retornoData ? `Retorno ${shortDateLabel(plan.retornoData)}${plan.retornoHora ? ` · ${plan.retornoHora}` : ''}` : 'Sem retorno marcado',
        signer ? signer.nomeCurto : clinic.equipe?.length ? 'Toda a equipe' : '',
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <div className="flex flex-1 flex-col px-5 pt-4">
      {/* Roteiros prontos: cartão lavanda, de propósito diferente dos passos abaixo. */}
      <section className="presets-card rounded-[22px] py-3.5 pl-3.5" aria-labelledby="presets-title">
        <div className="flex items-baseline justify-between gap-2 pr-3.5">
          <h2 id="presets-title" className="flex items-center gap-1.5 text-[0.86rem] font-bold text-ink">
            <Sparkles className="size-4 text-[var(--lilac-ink,var(--accent-strong))]" strokeWidth={STROKE + 0.2} />
            Roteiros prontos
          </h2>
          <span className="text-[0.7rem] text-muted">um toque e está montado</span>
        </div>
        <div className="no-scrollbar mt-3 flex snap-x gap-2 overflow-x-auto pr-3.5 pb-1">
          {presets.map(p => {
            const on = p.id === selectedPresetId
            const n = careCount(p.plan)
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => applyPreset(p)}
                title={p.descricao || p.nome}
                className="preset-tile flex min-h-[106px] w-[116px] shrink-0 snap-start flex-col gap-1.5 rounded-2xl p-2.5 text-left transition-transform active:scale-[0.98]"
              >
                <span className="flex items-center justify-between text-[var(--lilac-ink,var(--accent-strong))]">
                  {presetIcon(p)}
                  {on && <Check className="size-4 text-primary" strokeWidth={2.4} />}
                </span>
                <span className="text-[0.8rem] leading-tight font-semibold text-ink">{p.nome}</span>
                <span className="mt-auto text-[0.68rem] leading-snug text-muted">
                  {plural(n, 'cuidado', 'cuidados')}
                  {p.retornoDias ? ` · retorno ${p.retornoDias} dias` : ''}
                </span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => openPresetForm('new')}
            disabled={empty}
            className="flex min-h-[106px] w-[116px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--lilac-ink,var(--accent-strong))_40%,transparent)] bg-white/35 p-2.5 text-left text-[var(--lilac-ink,var(--accent-strong))] disabled:opacity-45"
          >
            <BookmarkPlus className="size-[18px]" strokeWidth={STROKE + 0.15} />
            <span className="text-[0.76rem] leading-tight font-semibold">Salvar o atual como modelo</span>
          </button>
        </div>

        {(selectedPreset || presetsChanged) && !presetForm && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pr-3.5 text-[0.72rem]">
            {selectedPreset && <span className="min-w-0 flex-1 truncate text-muted">{selectedPreset.descricao}</span>}
            {selectedPreset && presetModified && (
              <button type="button" onClick={() => openPresetForm('update')} className="font-semibold text-[var(--lilac-ink,var(--accent-strong))] hover:underline">
                Atualizar modelo
              </button>
            )}
            {selectedPreset && (
              <button type="button" onClick={deleteSelectedPreset} className="inline-flex items-center gap-1 text-muted hover:text-alert-ink">
                <Trash2 className="size-3.5" strokeWidth={STROKE} />
                Excluir
              </button>
            )}
            {presetsChanged && !selectedPreset && (
              <button type="button" onClick={restoreDefaultPresets} className="ml-auto inline-flex items-center gap-1 text-muted hover:text-ink">
                <RotateCcw className="size-3.5" strokeWidth={STROKE} />
                Restaurar modelos padrão
              </button>
            )}
          </div>
        )}

        {presetForm && (
          <div className="sheet-up mt-3 mr-3.5 space-y-2 rounded-2xl bg-surface p-3 shadow-[0_10px_24px_-18px_rgba(27,34,54,0.5)]">
            <div className="flex items-center justify-between">
              <p className="text-[0.8rem] font-semibold text-ink">{presetForm === 'update' ? 'Atualizar modelo' : 'Novo modelo'}</p>
              <button type="button" onClick={() => setPresetForm(null)} className="grid size-8 place-items-center rounded-full text-muted hover:text-ink" aria-label="Fechar">
                <X className="size-4" strokeWidth={STROKE} />
              </button>
            </div>
            <input
              type="text"
              value={presetName}
              onChange={e => setPresetName(e.target.value)}
              maxLength={40}
              placeholder="Nome (ex.: Siso + bruxismo)"
              aria-label="Nome do modelo"
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-[0.86rem] text-ink outline-none focus:border-accent"
            />
            <input
              type="text"
              value={presetDesc}
              onChange={e => setPresetDesc(e.target.value)}
              maxLength={80}
              placeholder="Para quê (opcional)"
              aria-label="Descrição do modelo"
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-[0.86rem] text-ink outline-none focus:border-accent"
            />
            {returnDays && returnDays > 0 ? (
              <p className="text-[0.7rem] text-muted">O retorno fica salvo como "em {returnDays} dias" e a data é recalculada a cada uso.</p>
            ) : null}
            <button type="button" onClick={submitPreset} disabled={!presetName.trim()} className={`${buttonClass.primary} min-h-11 w-full text-[0.84rem]`}>
              {presetForm === 'update' ? 'Salvar alterações' : 'Criar modelo'}
            </button>
          </div>
        )}
      </section>

      <div className="my-4 flex items-center gap-3 text-[0.72rem] font-medium text-muted">
        <span className="h-px flex-1 bg-line" />
        ou ajuste do seu jeito
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="flex flex-col gap-3">
        {showPosOp && (
          <Step n={1} title="O que foi feito hoje?" hint="Os cuidados certos entram sozinhos">
            <div className="flex flex-wrap gap-2">
              {allowedProcs.map(id => (
                <ChoiceChip key={id} active={plan.posOp?.proc === id} onClick={() => setProc(plan.posOp?.proc === id ? null : id)} label={PROC_SHORT[id]} />
              ))}
              <ChoiceChip active={!plan.posOp} onClick={() => setProc(null)} label="Nenhum" />
            </div>

            {plan.posOp && (
              <div className="mt-3">
                <p className="mb-1.5 text-[0.72rem] font-medium text-muted">Em que fase o paciente está?</p>
                <div role="radiogroup" aria-label="Fase da recuperação" className="grid grid-cols-3 gap-1 rounded-xl bg-bg p-1">
                  {PHASES.map(ph => {
                    const on = plan.posOp?.fase === ph.id
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => update(prev => (prev.posOp ? {...prev, posOp: {...prev.posOp, fase: ph.id}} : prev))}
                        className={`min-h-9 rounded-lg text-[0.78rem] font-semibold transition-colors ${on ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(27,34,54,0.12)]' : 'text-muted hover:text-ink'}`}
                      >
                        {PHASE_LABEL[ph.id]}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {suggestions.items.length > 0 && plan.posOp && (
              <div className="mt-3 rounded-2xl bg-[var(--lilac-soft,var(--accent-soft))] p-3">
                <p className="flex items-center gap-1.5 text-[0.74rem] font-semibold text-[var(--lilac-ink,var(--accent-strong))]">
                  <Sparkles className="size-3.5" strokeWidth={STROKE + 0.2} />
                  {suggestions.fromHistory
                    ? `Você costuma incluir com ${procedures[plan.posOp.proc].nome}`
                    : `Costuma acompanhar ${procedures[plan.posOp.proc].nome === 'extração' ? 'a extração' : `o ${procedures[plan.posOp.proc].nome}`}`}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestions.items.map(s => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => applySuggestion(s.code)}
                      className="min-h-9 rounded-full bg-surface px-3 text-[0.76rem] font-medium text-ink shadow-[0_1px_2px_rgba(27,34,54,0.08)] hover:text-[var(--lilac-ink,var(--accent-strong))]"
                    >
                      + {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Step>
        )}

        {(showAlivio || showHigiene || showPrimeira) && (
          <Step n={showPosOp ? 2 : 1} title="Para fazer em casa" hint="Pausas guiadas e higiene, no ritmo do paciente">
            {showAlivio && allowedPractices.length > 0 && (
              <>
                <p className="mb-1.5 text-[0.72rem] font-medium text-muted">Pausas guiadas</p>
                <div className="flex flex-wrap gap-2">
                  {allowedPractices.map(p => (
                    <ChoiceChip
                      key={p.id}
                      active={plan.alivio.includes(p.id)}
                      onClick={() => toggle('alivio', p.id)}
                      label={p.titulo}
                      meta={p.configuravel ? `${p.configuravel.min}–${p.configuravel.max} min` : `${p.minutos} min`}
                      icon={<PracticeGlyph icon={p.icone} className="size-3.5" />}
                    />
                  ))}
                </div>
              </>
            )}
            {showHigiene && allowedHygiene.length > 0 && (
              <>
                <p className={`mb-1.5 text-[0.72rem] font-medium text-muted ${showAlivio ? 'mt-3.5' : ''}`}>Higiene</p>
                <div className="flex flex-wrap gap-2">
                  {allowedHygiene.map(opt => (
                    <ChoiceChip
                      key={opt.id}
                      active={plan.higiene.includes(opt.id)}
                      onClick={() => toggle('higiene', opt.id)}
                      label={opt.titulo}
                      icon={<GuideGlyph icon={opt.icone} className="size-3.5" />}
                    />
                  ))}
                </div>
              </>
            )}
            {showPrimeira && (
              <div className={showAlivio || showHigiene ? 'mt-3.5' : ''}>
                <ChoiceChip
                  active={Boolean(plan.primeiraConsulta)}
                  onClick={() => update(prev => ({...prev, primeiraConsulta: !prev.primeiraConsulta}))}
                  label="Guia da primeira consulta"
                  icon={<CalendarCheck className="size-3.5" strokeWidth={STROKE + 0.1} />}
                />
              </div>
            )}
          </Step>
        )}

        <Step n={(showPosOp ? 1 : 0) + (showAlivio || showHigiene || showPrimeira ? 1 : 0) + 1} title="Retorno e recado" hint="Aparece na tela do paciente e vai para a agenda dele">
          <div className="flex flex-wrap gap-2">
            {RETURN_OPTIONS.map(days => {
              const on = !customDate && returnDays === days
              return (
                <ChoiceChip
                  key={days}
                  active={on}
                  onClick={() => setReturnInDays(on ? null : days)}
                  label={`Em ${days} dias`}
                  meta={on ? shortDateLabel(addDaysYmd(days)) : undefined}
                />
              )
            })}
            <ChoiceChip
              active={customDate || Boolean(plan.retornoData && !RETURN_OPTIONS.includes(returnDays ?? -1))}
              onClick={() => setCustomDate(true)}
              label="Outra data"
              meta={plan.retornoData && !RETURN_OPTIONS.includes(returnDays ?? -1) ? shortDateLabel(plan.retornoData) : undefined}
            />
          </div>

          {(customDate || plan.retornoData) && (
            <div className="mt-2.5 flex items-end gap-2">
              {customDate && (
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-[0.72rem] text-muted">
                  Data
                  <input
                    type="date"
                    value={plan.retornoData ?? ''}
                    min={addDaysYmd(0)}
                    onChange={e => update(prev => ({...prev, retornoData: e.target.value || undefined}))}
                    className="min-h-11 rounded-xl border border-line bg-bg px-3 text-[0.86rem] text-ink outline-none focus:border-accent"
                  />
                </label>
              )}
              <label className="flex w-[118px] shrink-0 flex-col gap-1 text-[0.72rem] text-muted">
                Horário (opcional)
                <input
                  type="time"
                  value={plan.retornoHora ?? ''}
                  disabled={!plan.retornoData}
                  onChange={e => update(prev => ({...prev, retornoHora: e.target.value || undefined}))}
                  className="min-h-11 rounded-xl border border-line bg-bg px-2.5 text-[0.86rem] text-ink outline-none focus:border-accent disabled:opacity-45"
                />
              </label>
              {plan.retornoData && (
                <button type="button" onClick={() => setReturnInDays(null)} className="ml-auto min-h-11 shrink-0 px-1 text-[0.74rem] text-muted hover:text-ink">
                  Sem retorno
                </button>
              )}
            </div>
          )}

          <div className="mt-3 border-t border-line/70 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {NOTE_CHIPS.filter(c => !plan.nota?.includes(c.text)).map(c => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => appendNote(c.text)}
                  className="min-h-9 rounded-full border border-dashed border-line px-3 text-[0.74rem] text-muted hover:border-accent hover:text-ink"
                >
                  + {c.label}
                </button>
              ))}
              {!noteOpen && !plan.nota && (
                <button
                  type="button"
                  onClick={() => setNoteOpen(true)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-line px-3 text-[0.74rem] text-muted hover:border-accent hover:text-ink"
                >
                  <PenLine className="size-3.5" strokeWidth={STROKE} />
                  Escrever recado
                </button>
              )}
            </div>
            {(noteOpen || plan.nota) && (
              <label className="mt-2.5 block">
                <span className="sr-only">Recado para o paciente</span>
                <textarea
                  rows={2}
                  value={plan.nota ?? ''}
                  maxLength={140}
                  autoFocus={noteOpen && !plan.nota}
                  onChange={e => update(prev => ({...prev, nota: e.target.value || undefined}))}
                  placeholder="Ex.: Retirada de pontos na próxima consulta."
                  className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-[0.86rem] text-ink outline-none focus:border-accent"
                />
                <span className="mt-1 flex justify-between text-[0.68rem] text-muted">
                  <span>Sem nome do paciente, CPF ou receita no recado.</span>
                  <span className="tabular">{(plan.nota ?? '').length}/140</span>
                </span>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMoreOpen(o => !o)}
            aria-expanded={moreOpen}
            className="mt-3 inline-flex min-h-9 items-center gap-1 text-[0.76rem] font-medium text-muted hover:text-ink"
          >
            Título e assinatura
            <ChevronDown className={`size-4 transition-transform duration-300 ${moreOpen ? 'rotate-180' : ''}`} strokeWidth={STROKE} />
          </button>
          {moreOpen && (
            <div className="mt-1 space-y-3">
              <label className="flex flex-col gap-1 text-[0.72rem] text-muted">
                Título na tela do paciente
                <input
                  type="text"
                  value={plan.titulo ?? ''}
                  maxLength={60}
                  onChange={e => update(prev => ({...prev, titulo: e.target.value || undefined}))}
                  placeholder="Padrão: Seu roteiro de cuidados"
                  className="min-h-11 rounded-xl border border-line bg-bg px-3 text-[0.86rem] text-ink outline-none focus:border-accent"
                />
              </label>
              {clinic.equipe && clinic.equipe.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[0.72rem] text-muted">Assinado por</p>
                  <div className="flex flex-wrap gap-2">
                    {(loggedMember ? [loggedMember] : clinic.equipe).map(m => (
                      <ChoiceChip key={m.id} active={plan.dentistaId === m.id} onClick={() => update(prev => ({...prev, dentistaId: m.id}))} label={m.nomeCurto} meta={`CRO ${m.cro}`} />
                    ))}
                    <ChoiceChip active={!plan.dentistaId} onClick={() => update(prev => ({...prev, dentistaId: undefined}))} label="Toda a equipe" />
                  </div>
                </div>
              )}
            </div>
          )}
        </Step>
      </div>

      <div className="flex-1" />

      {/* Barra de envio fixa: resumo do que vai, prévia e um toque para enviar. */}
      <div className="safe-bottom foot-fade sticky bottom-0 z-20 -mx-5 mt-4 px-4 pt-4">
        <div className="relative">
          {menuOpen && !empty && (
            <div className="sheet-up absolute right-0 bottom-full z-10 mb-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-[0_24px_48px_-24px_rgba(27,34,54,0.55)]">
              <MenuItem icon={<Link2 className="size-4" strokeWidth={STROKE} />} label="Copiar link" onClick={() => void handleCopy('link')} />
              <MenuItem icon={<Copy className="size-4" strokeWidth={STROKE} />} label="Copiar mensagem completa" onClick={() => void handleCopy('msg')} />
              {canShare() && <MenuItem icon={<Share2 className="size-4" strokeWidth={STROKE} />} label="Compartilhar…" onClick={() => void handleShare()} />}
              <div className="my-1 h-px bg-line" />
              <MenuItem icon={<RotateCcw className="size-4" strokeWidth={STROKE} />} label="Limpar e começar outro" onClick={clearForm} muted />
            </div>
          )}
          <div className="soft-card flex items-center gap-1.5 rounded-[20px] border border-line bg-surface p-2 pl-3.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.88rem] font-semibold text-ink">{summaryTitle}</p>
              <p className="truncate text-[0.72rem] text-muted">{summaryLine}</p>
            </div>
            {!empty && (
              <>
                <Link
                  to={previewPath}
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-bg hover:text-ink"
                  aria-label="Ver como o paciente vai ver"
                  title="Ver como o paciente"
                >
                  <Eye className="size-[19px]" strokeWidth={STROKE} />
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuOpen(o => !o)}
                  aria-expanded={menuOpen}
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-bg hover:text-ink"
                  aria-label="Outras formas de enviar"
                >
                  <Ellipsis className="size-[19px]" strokeWidth={STROKE} />
                </button>
              </>
            )}
            {empty ? (
              <button type="button" disabled className={`${buttonClass.whatsapp} min-h-11 px-4 text-[0.86rem]`}>
                <WhatsGlyph className="size-[17px]" />
                Enviar
              </button>
            ) : (
              <a href={waHref(planMessage)} target="_blank" rel="noopener noreferrer" onClick={handleWhatsApp} className={`${buttonClass.whatsapp} min-h-11 px-4 text-[0.86rem]`}>
                <WhatsGlyph className="size-[17px]" />
                Enviar
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Step({n, title, hint, children}: {n: number; title: string; hint?: string; children: ReactNode}) {
  return (
    <section className="soft-card rounded-[20px] border border-line bg-surface p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-[var(--lilac-soft,var(--accent-soft))] text-[0.72rem] font-bold text-[var(--lilac-ink,var(--accent-strong))] tabular">
          {n}
        </span>
        <div className="min-w-0">
          <h3 className="text-[0.94rem] leading-tight font-semibold text-ink">{title}</h3>
          {hint && <p className="mt-0.5 text-[0.74rem] text-muted">{hint}</p>}
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function ChoiceChip({active, onClick, label, meta, icon}: {active: boolean; onClick: () => void; label: string; meta?: string; icon?: ReactNode}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-[0.8rem] leading-tight transition-colors ${
        active
          ? 'border-primary bg-primary font-medium text-on-primary'
          : 'border-line bg-bg text-ink hover:border-[color-mix(in_srgb,var(--lilac,var(--accent))_55%,var(--border))]'
      }`}
    >
      {active ? <Check className="size-3.5 shrink-0" strokeWidth={2.4} /> : icon ? <span className="shrink-0 text-[var(--lilac-ink,var(--accent-strong))]">{icon}</span> : null}
      <span>{label}</span>
      {meta && <span className={`text-[0.7rem] ${active ? 'text-on-primary/75' : 'text-muted'}`}>· {meta}</span>}
    </button>
  )
}

function MenuItem({icon, label, onClick, muted = false}: {icon: ReactNode; label: string; onClick: () => void; muted?: boolean}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.84rem] hover:bg-bg ${muted ? 'text-muted' : 'font-medium text-ink'}`}
    >
      <span className={muted ? '' : 'text-[var(--lilac-ink,var(--accent-strong))]'}>{icon}</span>
      {label}
    </button>
  )
}

/* ── Envio rápido ───────────────────────────────────────────────────── */

const GROUP_TONE: Record<QuickGroup, CSSProperties> = {
  procedimento: {'--ti': 'var(--tone-green)', '--ts': 'var(--tone-green-soft)'} as CSSProperties,
  'bem-estar': {'--ti': 'var(--tone-lilac)', '--ts': 'var(--tone-lilac-soft)'} as CSSProperties,
  rotina: {'--ti': 'var(--tone-aqua)', '--ts': 'var(--tone-aqua-soft)'} as CSSProperties,
  clinica: {'--ti': 'var(--gold-ink, var(--accent-strong))', '--ts': 'var(--gold-soft, var(--accent-soft))'} as CSSProperties,
}

function QuickGlyph({icon, className}: {icon: QuickIcon; className: string}) {
  const p = {className, strokeWidth: STROKE + 0.15}
  switch (icon) {
    case 'clipboard': return <ClipboardIcon {...p} />
    case 'waves': return <WavesIcon {...p} />
    case 'moon': return <Moon {...p} />
    case 'wind': return <Wind {...p} />
    case 'brush': return <Toothbrush {...p} />
    case 'floss': return <Floss {...p} />
    case 'shield': return <Shield {...p} />
    case 'aligner': return <Aligner {...p} />
    case 'home': return <House {...p} />
    case 'calendar': return <CalendarCheck {...p} />
    case 'users': return <Users {...p} />
    case 'star': return <Star {...p} />
  }
}

const RECENT_MS = 30 * 60 * 1000

function QuickSend({
  clinic,
  origin,
  notify,
  onSend,
  sendVersion,
}: {
  clinic: Clinic
  origin: string
  notify: Notify
  onSend: (entry: Parameters<typeof logSend>[0]) => void
  sendVersion: number
}) {
  const messages = useMemo(() => clinicQuickMessages(clinic), [clinic])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<QuickGroup | 'todos'>('todos')
  const [openId, setOpenId] = useState('')
  const [editingId, setEditingId] = useState('')
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [qrFull, setQrFull] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // sendVersion: atualiza contagens e o aviso "Enviado há…" logo depois de cada envio.
  const counts = useMemo(() => quickCounts(clinic.slug), [clinic.slug, sendVersion])
  const lastSent = useMemo(() => lastQuickSends(clinic.slug), [clinic.slug, sendVersion])
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [sendVersion])

  const portalUrl = `${origin}/${clinic.slug}`
  const phoneDigits = phone.replace(/\D/g, '')
  const validPhone = phoneDigits.length >= 10 && phoneDigits.length <= 13 ? phoneDigits : undefined

  const textOf = (m: QuickMessage) => edits[m.id] ?? messageText(m, clinic, origin)

  const q = query.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const matches = (m: QuickMessage) => {
    if (filter !== 'todos' && m.grupo !== filter) return false
    if (!q) return true
    const hay = `${m.rotulo} ${m.resumo}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '')
    return hay.includes(q)
  }
  const visible = messages.filter(matches)
  const top = !q && filter === 'todos'
    ? [...messages].filter(m => (counts.get(m.id) ?? 0) > 0).sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0)).slice(0, 3)
    : []
  const topIds = new Set(top.map(m => m.id))
  const groups = QUICK_GROUPS.filter(g => messages.some(m => m.grupo === g.id))

  const register = (m: QuickMessage, canal: SendChannel) =>
    onSend({slug: clinic.slug, tipo: 'rapido', item: m.id, nome: m.rotulo, canal})

  const handleWhats = (m: QuickMessage) => {
    register(m, 'whatsapp')
    track(clinic.slug, 'whatsapp', `/${clinic.slug}/clinica`)
    notify({msg: `${m.rotulo} aberto no WhatsApp`})
  }

  const handleCopy = async (m: QuickMessage) => {
    await copyToClipboard(textOf(m))
    register(m, 'copiar')
    track(clinic.slug, 'copiar', `/${clinic.slug}/clinica`)
    notify({msg: `Mensagem "${m.rotulo}" copiada`})
  }

  const handleShare = async (m: QuickMessage) => {
    if (await shareNative(m.rotulo, textOf(m))) {
      register(m, 'compartilhar')
      notify({msg: `${m.rotulo} compartilhado`})
    }
  }

  const openQr = () => {
    setQrFull(true)
    onSend({slug: clinic.slug, tipo: 'rapido', item: 'portal-recepcao', nome: 'QR na recepção', canal: 'qr'})
  }

  const row = (m: QuickMessage) => {
    const open = openId === m.id
    const count = counts.get(m.id) ?? 0
    const last = lastSent.get(m.id)
    const recent = last && now - last < RECENT_MS ? last : undefined
    const editing = editingId === m.id
    return (
      <li key={m.id} className="soft-card overflow-hidden rounded-[18px] border border-line bg-surface" style={GROUP_TONE[m.grupo]}>
        <div className="flex items-center gap-2 py-2 pr-2 pl-2.5">
          <button
            type="button"
            onClick={() => {
              setOpenId(open ? '' : m.id)
              if (open) setEditingId('')
            }}
            aria-expanded={open}
            className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[var(--ts)] text-[var(--ti)]">
              <QuickGlyph icon={m.icone} className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.88rem] font-semibold text-ink">{m.rotulo}</span>
              <span className="block truncate text-[0.72rem] text-muted">
                {recent ? (
                  <span className="font-semibold text-[var(--lilac-ink,var(--accent-strong))]">Enviado {agoLabel(recent, now)} · </span>
                ) : count > 0 ? (
                  <span className="mr-1 inline-block rounded-md bg-bg px-1.5 py-px text-[0.66rem] font-semibold text-ink tabular">{count}×</span>
                ) : null}
                {m.resumo}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy(m)}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-bg hover:text-ink"
            aria-label={`Copiar mensagem: ${m.rotulo}`}
          >
            <Copy className="size-[17px]" strokeWidth={STROKE} />
          </button>
          <a
            href={waHref(textOf(m), validPhone)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleWhats(m)}
            className="btn-wa grid size-10 shrink-0 place-items-center rounded-xl bg-[#1FA855] text-white transition-colors hover:bg-[#1A944B]"
            aria-label={`Enviar no WhatsApp: ${m.rotulo}`}
          >
            <WhatsGlyph className="size-[18px]" />
          </a>
        </div>
        {open && (
          <div className="sheet-up px-3 pb-3">
            {editing ? (
              <textarea
                value={textOf(m)}
                onChange={e => setEdits(prev => ({...prev, [m.id]: e.target.value}))}
                rows={6}
                autoFocus
                aria-label={`Texto da mensagem: ${m.rotulo}`}
                className="w-full rounded-[14px] border border-line bg-bg px-3 py-2.5 text-[0.8rem] leading-relaxed text-ink outline-none focus:border-accent"
              />
            ) : (
              <p className="wa-bubble px-3 py-2.5 text-[0.8rem] leading-relaxed break-words whitespace-pre-line text-[#1f2b22]">{textOf(m)}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {!m.externo && (
                <Link to={`/${clinic.slug}${m.caminho}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-bg px-3 text-[0.74rem] font-medium text-ink hover:text-[var(--lilac-ink,var(--accent-strong))]">
                  <Eye className="size-3.5" strokeWidth={STROKE} />
                  Ver como o paciente
                </Link>
              )}
              {canShare() && (
                <button type="button" onClick={() => void handleShare(m)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-bg px-3 text-[0.74rem] font-medium text-ink hover:text-[var(--lilac-ink,var(--accent-strong))]">
                  <Share2 className="size-3.5" strokeWidth={STROKE} />
                  Compartilhar
                </button>
              )}
              {editing ? (
                <>
                  <button type="button" onClick={() => setEditingId('')} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-3 text-[0.74rem] font-semibold text-on-primary">
                    <Check className="size-3.5" strokeWidth={2.2} />
                    Pronto
                  </button>
                  {edits[m.id] !== undefined && (
                    <button
                      type="button"
                      onClick={() => setEdits(prev => {
                        const {[m.id]: _, ...rest} = prev
                        return rest
                      })}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-[0.74rem] text-muted hover:text-ink"
                    >
                      Voltar ao texto original
                    </button>
                  )}
                </>
              ) : (
                <button type="button" onClick={() => setEditingId(m.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-bg px-3 text-[0.74rem] font-medium text-ink hover:text-[var(--lilac-ink,var(--accent-strong))]">
                  <PenLine className="size-3.5" strokeWidth={STROKE} />
                  Editar antes de enviar
                </button>
              )}
            </div>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="px-5 pt-5 pb-10">
      <section>
        <h2 className="text-[1.3rem] leading-tight font-bold tracking-[-0.02em] text-ink">Envio rápido</h2>
        <p className="mt-0.5 text-[0.8rem] text-muted">Uma orientação, um toque. Para roteiros completos, use a aba Roteiro.</p>
      </section>

      <section className="qr-card mt-4 flex items-center gap-4 rounded-[22px] p-4">
        <button type="button" onClick={openQr} className="shrink-0 rounded-[14px] bg-white p-2 shadow-[0_8px_18px_-12px_rgba(0,0,0,0.6)]" aria-label="Mostrar QR em tela cheia">
          <QrCode value={portalUrl} className="size-[78px]" label={`QR Code do portal ${clinic.nome}`} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[0.96rem] font-semibold">Portal na recepção</p>
          <p className="mt-0.5 text-[0.74rem] leading-snug text-white/75">Mostre o QR e o paciente abre o app na hora, sem digitar nada.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" onClick={openQr} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#EAD3A0] px-3 text-[0.76rem] font-semibold text-[#3A2E12] hover:bg-[#F0DCAA]">
              <Maximize2 className="size-3.5" strokeWidth={STROKE + 0.3} />
              Tela cheia
            </button>
            <button
              type="button"
              onClick={async () => {
                await copyToClipboard(portalUrl)
                notify({msg: 'Link do portal copiado'})
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-white/12 px-3 text-[0.76rem] font-semibold text-white hover:bg-white/20"
            >
              <Link2 className="size-3.5" strokeWidth={STROKE + 0.3} />
              Copiar link
            </button>
          </div>
        </div>
      </section>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[17px] -translate-y-1/2 text-muted" strokeWidth={STROKE} />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Buscar orientação…"
          aria-label="Buscar orientação"
          className="soft-card min-h-12 w-full rounded-2xl border border-line bg-surface pr-3.5 pl-10 text-[0.88rem] text-ink outline-none focus:border-accent"
        />
      </div>

      <div className="no-scrollbar -mx-5 mt-2.5 flex gap-1.5 overflow-x-auto px-5" role="radiogroup" aria-label="Filtrar por momento">
        {[{id: 'todos' as const, rotulo: 'Todos'}, ...groups].map(g => {
          const on = filter === g.id
          return (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setFilter(g.id)}
              className={`min-h-9 shrink-0 rounded-full px-3.5 text-[0.76rem] font-semibold whitespace-nowrap transition-colors ${on ? 'bg-primary text-on-primary' : 'bg-surface text-muted shadow-[inset_0_0_0_1px_var(--border)] hover:text-ink'}`}
            >
              {g.rotulo}
            </button>
          )
        })}
      </div>

      <div className="mt-3">
        {phoneOpen ? (
          <div className="sheet-up flex items-center gap-2 rounded-2xl bg-[var(--lilac-soft,var(--accent-soft))] p-2 pl-3">
            <Phone className="size-4 shrink-0 text-[var(--lilac-ink,var(--accent-strong))]" strokeWidth={STROKE} />
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="DDD + número"
              aria-label="Número de WhatsApp do paciente (não fica salvo)"
              autoComplete="off"
              className="min-h-10 min-w-0 flex-1 bg-transparent text-[0.86rem] text-ink outline-none placeholder:text-muted"
            />
            <span className="text-[0.66rem] text-muted">{validPhone ? 'pronto' : 'não fica salvo'}</span>
            <button
              type="button"
              onClick={() => {
                setPhone('')
                setPhoneOpen(false)
              }}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
              aria-label="Tirar o número"
            >
              <X className="size-4" strokeWidth={STROKE} />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setPhoneOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 text-[0.76rem] font-medium text-muted hover:text-ink">
            <Phone className="size-3.5" strokeWidth={STROKE} />
            Enviar direto para um número
          </button>
        )}
      </div>

      {top.length > 0 && (
        <section className="mt-4">
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h3 className="eyebrow text-muted">Mais enviados</h3>
            <span className="text-[0.68rem] text-muted">aprende com o seu uso</span>
          </div>
          <ul className="flex flex-col gap-2">{top.map(row)}</ul>
        </section>
      )}

      {groups.map(g => {
        const items = visible.filter(m => m.grupo === g.id && !topIds.has(m.id))
        if (items.length === 0) return null
        return (
          <section key={g.id} className="mt-5">
            <h3 className="eyebrow mb-2 px-1 text-muted">{g.rotulo}</h3>
            <ul className="flex flex-col gap-2">{items.map(row)}</ul>
          </section>
        )
      })}

      {visible.length === 0 && (
        <p className="mt-8 text-center text-[0.84rem] text-muted">
          Nada encontrado para "{query}". Tente outra palavra ou monte um roteiro.
        </p>
      )}

      {qrFull && <QrFullScreen clinic={clinic} url={portalUrl} onClose={() => setQrFull(false)} />}
    </div>
  )
}

function QrFullScreen({clinic, url, onClose}: {clinic: Clinic; url: string; onClose: () => void}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return (
    <div className="fade-in fixed inset-0 z-[70] flex flex-col items-center justify-center bg-bg px-6 text-center" role="dialog" aria-modal="true" aria-label="QR Code do portal">
      <button type="button" onClick={onClose} className="safe-top absolute top-3 right-3 grid size-12 place-items-center rounded-full text-ink hover:bg-surface" aria-label="Fechar">
        <X className="size-6" strokeWidth={STROKE} />
      </button>
      <ClinicMark initials={clinic.iniciaisMonograma} logoUrl={clinic.logoUrl} marca={clinic.marca} size={64} />
      <p className={`mt-2 text-[1.3rem] font-bold text-primary ${clinic.brandFont === 'rounded' ? 'font-brand' : ''}`}>{clinic.nome}</p>
      <p className="mt-1 text-[0.9rem] text-muted">Aponte a câmera do celular para abrir o Portal do Paciente</p>
      <div className="soft-card mt-6 rounded-[28px] border border-line bg-white p-5">
        <QrCode value={url} className="size-[min(72vw,340px)]" label={`QR Code do portal ${clinic.nome}`} />
      </div>
      <p className="mt-4 text-[0.78rem] break-all text-muted">{url.replace(/^https?:\/\//, '')}</p>
    </div>
  )
}

/* ── Métricas ───────────────────────────────────────────────────────── */

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const WEEKDAY_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

function timeSavedLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

function Delta({cur, prev, prevLabel, compact = false}: {cur: number; prev: number; prevLabel: string; compact?: boolean}) {
  if (cur === 0 && prev === 0) return null
  const diff = cur - prev
  const text = compact
    ? diff === 0 ? '=' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}`
    : diff === 0 ? `Igual a ${prevLabel}` : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} ${diff > 0 ? 'a mais' : 'a menos'} que em ${prevLabel}`
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[0.68rem] font-semibold tabular ${
        diff > 0 ? 'bg-[var(--tone-green-soft)] text-[var(--tone-green)]' : 'bg-bg text-muted'
      }`}
      title={`Em ${prevLabel}: ${prev}`}
    >
      {text}
    </span>
  )
}

function heatLevel(count: number, max: number) {
  if (count <= 0 || max <= 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)))
}

const HEAT_MIX = ['9%', '28%', '48%', '72%', '100%']

function pickTip(stats: UsageStats, clinic: Clinic): {title: string; text: string} {
  const tips: {title: string; text: string}[] = []
  if (stats.roteirosTotal === 0) {
    tips.push({title: 'Comece pelos roteiros prontos', text: 'Um toque monta o roteiro inteiro; é só conferir o retorno e enviar.'})
  }
  if (clinicHasModule(clinic, 'higiene') && clinicHygieneIds(clinic).includes('alinhadores') && !stats.codigosUsados.has('hg:alinhadores') && !stats.codigosUsados.has('rapido:alinhadores')) {
    tips.push({title: 'Pacientes com alinhadores?', text: 'O guia de alinhadores (tempo de uso, limpeza e troca) entra no roteiro em um toque, em Higiene.'})
  }
  if (clinic.linkGoogleAvaliacao && stats.avaliacoes === 0) {
    tips.push({title: 'Avaliações no Google', text: 'Depois de um atendimento que deu certo, o envio rápido "Avaliar no Google" leva dois segundos.'})
  }
  if (!stats.usouQr) {
    tips.push({title: 'QR na recepção', text: 'Deixe o QR em tela cheia no balcão: o paciente abre o portal enquanto espera.'})
  }
  if (clinicHasModule(clinic, 'alivio') && !stats.codigosUsados.has('al:antes-de-dormir') && !stats.codigosUsados.has('rapido:antes-de-dormir')) {
    tips.push({title: 'Bruxismo noturno', text: 'A pausa "Antes de dormir" tem 10 minutos e é feita na cama; combina com a placa.'})
  }
  tips.push({title: 'Seus modelos', text: 'Ajustou um roteiro que funciona? Salve como modelo e ele vira um toque nos roteiros prontos.'})
  return tips[new Date().getMonth() % tips.length] ?? tips[0]
}

function MetricsSection({clinic, sendVersion, onCleared}: {clinic: Clinic; sendVersion: number; onCleared: () => void}) {
  const [back, setBack] = useState(0)
  const [confirmClear, setConfirmClear] = useState(false)
  const weekdays = useMemo(() => workingWeekdays(clinic), [clinic])
  // sendVersion: recalcula quando algo é enviado ou o histórico é apagado.
  const stats = useMemo(() => usageStats(clinic.slug, back, weekdays), [clinic.slug, back, weekdays, sendVersion])
  const prevLabel = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() - back - 1, 1).toLocaleDateString('pt-BR', {month: 'long'})
  }, [back])
  const [patients, setPatients] = useState<PatientUsage | null>(null)

  useEffect(() => {
    if (!remoteAnalytics) return
    let alive = true
    const now = new Date()
    const from = new Date(now.getFullYear(), now.getMonth() - back, 1)
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 1)
    setPatients(null)
    void fetchPatientUsage(clinic.slug, from, to).then(r => { if (alive) setPatients(r) })
    return () => { alive = false }
  }, [clinic.slug, back])

  useEffect(() => {
    if (!confirmClear) return
    const t = setTimeout(() => setConfirmClear(false), 4500)
    return () => clearTimeout(t)
  }, [confirmClear])

  const heatMax = Math.max(0, ...stats.semanas.flat().map(d => d.count))
  const topMax = Math.max(1, ...stats.top.map(t => t.total))
  const dayMax = Math.max(0, ...stats.porDia.map(d => d.total))
  const peak = dayMax > 0 ? stats.porDia.find(d => d.total === dayMax) : undefined
  const tip = useMemo(() => pickTip(stats, clinic), [stats, clinic])
  const monthTitle = stats.monthLabel.charAt(0).toUpperCase() + stats.monthLabel.slice(1)
  const rows = weekdays

  return (
    <div className="flex flex-col gap-3 px-5 pt-5 pb-10">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[0.74rem] font-medium text-muted">Seu uso do OdontoGuia</p>
          <h2 className="text-[1.3rem] leading-tight font-bold tracking-[-0.02em] text-ink">{monthTitle}</h2>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setBack(b => Math.min(11, b + 1))}
            disabled={back >= 11}
            className="soft-card grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink disabled:opacity-40"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="size-[18px]" strokeWidth={STROKE} />
          </button>
          <button
            type="button"
            onClick={() => setBack(b => Math.max(0, b - 1))}
            disabled={back === 0}
            className="soft-card grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink disabled:opacity-40"
            aria-label="Próximo mês"
          >
            <ChevronRight className="size-[18px]" strokeWidth={STROKE} />
          </button>
        </div>
      </header>

      {/* Número principal */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
        <p className="text-[0.8rem] font-medium text-muted">Pacientes orientados em {stats.monthLabel}</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
          <span className="text-[3.4rem] leading-none font-extrabold tracking-[-0.03em] text-ink tabular">{stats.orientados}</span>
          <span className="pb-2"><Delta cur={stats.orientados} prev={stats.orientadosPrev} prevLabel={prevLabel} /></span>
        </div>
        <p className="mt-2 text-[0.8rem] leading-snug text-muted">
          {stats.orientados > 0 ? (
            <>
              Cerca de <b className="font-semibold text-ink">{timeSavedLabel(stats.minutosPoupados)}</b> de explicações que você não precisou repetir na cadeira.
            </>
          ) : stats.isCurrentMonth ? (
            `Cada orientação enviada poupa cerca de ${MINUTES_PER_ORIENTATION} minutos de explicação na cadeira.`
          ) : (
            'Nenhum envio neste mês.'
          )}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Kpi label="Roteiros enviados" value={stats.roteiros} delta={<Delta cur={stats.roteiros} prev={stats.roteirosPrev} prevLabel={prevLabel} compact />} />
        <Kpi label="Envios rápidos" value={stats.rapidos} delta={<Delta cur={stats.rapidos} prev={stats.rapidosPrev} prevLabel={prevLabel} compact />} />
        <Kpi label="Dias com uso" value={stats.diasComUso} suffix={`de ${stats.diasUteis} dias úteis`} />
        <Kpi label="Avaliações pedidas" value={stats.avaliacoes} delta={<Delta cur={stats.avaliacoes} prev={stats.avaliacoesPrev} prevLabel={prevLabel} compact />} />
      </div>

      {/* Ritmo: 12 semanas × dias de atendimento */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4" style={{'--heat': 'var(--lilac-ink, var(--accent-strong))'} as CSSProperties}>
        <div className="flex items-baseline justify-between">
          <h3 className="text-[0.92rem] font-semibold text-ink">Seu ritmo</h3>
          <span className="text-[0.7rem] text-muted">últimas 12 semanas</span>
        </div>
        <div className="mt-3 flex gap-2">
          <div className="grid shrink-0 gap-[3px] pt-px" style={{gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))`}}>
            {rows.map(dow => (
              <span key={dow} className="flex h-[17px] items-center text-[0.6rem] text-muted">{WEEKDAY_SHORT[dow]}</span>
            ))}
          </div>
          <div className="grid flex-1 gap-[3px]" style={{gridTemplateColumns: 'repeat(12, minmax(0, 1fr))'}}>
            {stats.semanas.map((week, w) => (
              <div key={w} className="grid gap-[3px]" style={{gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))`}}>
                {rows.map(dow => {
                  const day = week.find(d => d.dow === dow)
                  if (!day) return <span key={dow} />
                  const level = heatLevel(day.count, heatMax)
                  const [y, mo, da] = day.date.split('-')
                  const label = `${WEEKDAY_SHORT[dow].toLowerCase()}, ${da}/${mo}/${y.slice(2)} · ${day.future ? 'ainda não chegou' : plural(day.count, 'envio', 'envios')}`
                  return (
                    <span
                      key={dow}
                      title={label}
                      aria-label={label}
                      className={`heat-cell h-[17px] rounded-[4px] ${day.future ? 'opacity-35' : ''}`}
                      style={{background: `color-mix(in srgb, var(--heat) ${HEAT_MIX[level]}, var(--surface))`}}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2.5 flex items-center justify-end gap-1 text-[0.62rem] text-muted">
          menos
          {HEAT_MIX.map(mix => (
            <span key={mix} className="size-[10px] rounded-[3px]" style={{background: `color-mix(in srgb, var(--heat) ${mix}, var(--surface))`}} />
          ))}
          mais
        </div>
      </section>

      {/* O que mais envia */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
        <h3 className="text-[0.92rem] font-semibold text-ink">O que você mais envia</h3>
        {stats.top.length === 0 ? (
          <p className="mt-2 text-[0.8rem] text-muted">Sem envios em {stats.monthLabel}.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {stats.top.map(t => (
              <li key={t.nome} title={`${t.nome}: ${plural(t.total, 'envio', 'envios')}`}>
                <div className="flex items-baseline justify-between gap-3 text-[0.8rem]">
                  <span className="min-w-0 truncate text-ink">{t.nome}</span>
                  <span className="font-semibold text-ink tabular">{t.total}</span>
                </div>
                <div className="mt-1 h-[10px] rounded-r-[4px] bg-bg">
                  <div className="h-full rounded-r-[4px] bg-[var(--lilac,var(--accent))]" style={{width: `${Math.max(4, (t.total / topMax) * 100)}%`}} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quando mais envia */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
        <h3 className="text-[0.92rem] font-semibold text-ink">Quando você mais envia</h3>
        {peak ? (
          <p className="mt-0.5 text-[0.76rem] text-muted">
            {WEEKDAY_LONG[peak.dow].charAt(0).toUpperCase() + WEEKDAY_LONG[peak.dow].slice(1)} é o seu dia de mais envios.
          </p>
        ) : (
          <p className="mt-0.5 text-[0.76rem] text-muted">Os dias aparecem aqui conforme você envia.</p>
        )}
        <div className="mt-3 flex h-[108px] items-end gap-2" role="img" aria-label={stats.porDia.map(d => `${WEEKDAY_LONG[d.dow]}: ${d.total}`).join(', ')}>
          {stats.porDia.map(d => {
            const h = dayMax ? Math.max(d.total ? 8 : 3, (d.total / dayMax) * 80) : 3
            const isPeak = peak?.dow === d.dow
            return (
              <div key={d.dow} className="flex flex-1 flex-col items-center gap-1" title={`${WEEKDAY_LONG[d.dow]}: ${plural(d.total, 'envio', 'envios')}`}>
                <span className="text-[0.66rem] font-semibold text-ink tabular">{d.total || ''}</span>
                <span
                  className="w-full max-w-[24px] rounded-t-[4px]"
                  style={{height: h, background: isPeak ? 'var(--lilac-ink, var(--accent-strong))' : 'color-mix(in srgb, var(--lilac, var(--accent)) 55%, var(--surface))'}}
                />
                <span className={`text-[0.66rem] ${isPeak ? 'font-semibold text-ink' : 'text-muted'}`}>{WEEKDAY_SHORT[d.dow]}</span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Uso dos pacientes (só com o contador anônimo ligado) */}
      {remoteAnalytics && patients && (
        <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
          <h3 className="text-[0.92rem] font-semibold text-ink">Como os pacientes usam</h3>
          <p className="mt-0.5 text-[0.74rem] text-muted">Contagem anônima, de todos os aparelhos</p>
          <ul className="mt-3 space-y-3">
            <PatientRow
              label="Viram o roteiro"
              value={patients.viramRoteiro}
              detail={stats.roteiros > 0 && patients.viramRoteiro <= stats.roteiros ? `de ${stats.roteiros} enviados · ${Math.round((patients.viramRoteiro / stats.roteiros) * 100)}%` : undefined}
              share={stats.roteiros > 0 ? Math.min(1, patients.viramRoteiro / stats.roteiros) : undefined}
            />
            <PatientRow label="Abriram os cuidados" value={patients.viramCuidados} detail="pós-procedimento e higiene" />
            <PatientRow label="Fizeram uma pausa guiada" value={patients.pausas} />
          </ul>
        </section>
      )}

      {/* Conquistas */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
        <h3 className="text-[0.92rem] font-semibold text-ink">Conquistas</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Badge icon={<Award className="size-5" strokeWidth={STROKE + 0.2} />} title="Primeiro roteiro" done={stats.roteirosTotal >= 1} hint="envie o primeiro" />
          <Badge
            icon={<Trophy className="size-5" strokeWidth={STROKE + 0.2} />}
            title="10 roteiros no mês"
            done={stats.roteiros >= 10}
            hint={`faltam ${Math.max(0, 10 - stats.roteiros)}`}
            progress={Math.min(1, stats.roteiros / 10)}
          />
          <Badge
            icon={<Flame className="size-5" strokeWidth={STROKE + 0.2} />}
            title="4 semanas seguidas"
            done={stats.sequenciaSemanas >= 4}
            hint={`faltam ${Math.max(0, 4 - stats.sequenciaSemanas)}`}
            progress={Math.min(1, stats.sequenciaSemanas / 4)}
          />
        </div>
      </section>

      {/* Dica do mês */}
      <section className="rounded-[22px] bg-[var(--lilac-soft,var(--accent-soft))] p-4">
        <p className="flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.04em] text-[var(--lilac-ink,var(--accent-strong))] uppercase">
          <Lightbulb className="size-3.5" strokeWidth={STROKE + 0.3} />
          Dica do mês
        </p>
        <p className="mt-1.5 text-[0.88rem] font-semibold text-ink">{tip.title}</p>
        <p className="mt-0.5 text-[0.8rem] leading-snug text-muted">{tip.text}</p>
      </section>

      {/* Contato com o desenvolvedor */}
      <section className="soft-card rounded-[22px] border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--gold-soft,var(--accent-soft))] text-[var(--gold-ink,var(--accent-strong))]">
            <MessageCircleHeart className="size-[22px]" strokeWidth={STROKE + 0.15} />
          </span>
          <div className="min-w-0">
            <p className="text-[0.94rem] font-semibold text-ink">Precisa de ajuda ou teve uma ideia?</p>
            <p className="mt-0.5 text-[0.78rem] text-muted">Fale direto com o desenvolvedor do app.</p>
          </div>
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <a href={`mailto:${DEV_EMAIL}?subject=${encodeURIComponent(`OdontoGuia · ${clinic.nome}`)}`} className={`${buttonClass.outline} min-h-11 text-[0.84rem]`}>
            <Mail className="size-[17px] text-[var(--lilac-ink,var(--accent-strong))]" strokeWidth={STROKE} />
            E-mail
          </a>
          <a
            href={waHref(`Olá! Uso o OdontoGuia na ${clinic.nome} e queria falar sobre o app.`, DEV_WHATSAPP)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClass.whatsapp} min-h-11 text-[0.84rem]`}
          >
            <WhatsGlyph className="size-[17px]" />
            WhatsApp
          </a>
        </div>
        <p className="mt-2.5 text-center text-[0.7rem] text-muted">
          {DEV_EMAIL} · {DEV_WHATSAPP_LABEL}
        </p>
      </section>

      <footer className="mt-1 px-2 text-center text-[0.7rem] leading-relaxed text-muted">
        <p>
          Estes números vêm só deste aparelho. Nenhum dado de paciente é coletado.
          {stats.primeiroUso ? ` Contando desde ${new Date(stats.primeiroUso).toLocaleDateString('pt-BR')}.` : ''}
        </p>
        {stats.primeiroUso ? (
          <button
            type="button"
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true)
              setConfirmClear(false)
              onCleared()
            }}
            className={`mt-1.5 min-h-9 underline-offset-4 hover:underline ${confirmClear ? 'font-semibold text-alert-ink' : ''}`}
          >
            {confirmClear ? 'Toque de novo para apagar o histórico' : 'Apagar histórico deste aparelho'}
          </button>
        ) : null}
      </footer>
    </div>
  )
}

function Kpi({label, value, suffix, delta}: {label: string; value: number; suffix?: string; delta?: ReactNode}) {
  return (
    <div className="soft-card rounded-[20px] border border-line bg-surface p-3.5">
      <p className="text-[0.74rem] text-muted">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-[1.7rem] leading-none font-bold tracking-[-0.02em] text-ink tabular">{value}</span>
        {delta}
      </div>
      {suffix && <p className="mt-1 text-[0.7rem] text-muted">{suffix}</p>}
    </div>
  )
}

function PatientRow({label, value, detail, share}: {label: string; value: number; detail?: string; share?: number}) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[0.82rem] text-ink">{label}</span>
        <span className="text-[1.05rem] font-bold text-ink tabular">{value}</span>
      </div>
      {detail && <p className="text-[0.7rem] text-muted">{detail}</p>}
      {share !== undefined && (
        <div className="mt-1 h-[8px] rounded-r-[4px] bg-bg">
          <div className="h-full rounded-r-[4px] bg-[var(--tone-green)]" style={{width: `${Math.max(3, share * 100)}%`}} />
        </div>
      )}
    </li>
  )
}

function Badge({icon, title, done, hint, progress}: {icon: ReactNode; title: string; done: boolean; hint: string; progress?: number}) {
  return (
    <div className={`flex flex-col items-center rounded-2xl px-1.5 py-3 text-center ${done ? 'bg-[var(--gold-soft,var(--accent-soft))]' : 'bg-bg'}`}>
      <span className={`grid size-10 place-items-center rounded-full ${done ? 'bg-surface text-[var(--gold-ink,var(--accent-strong))] shadow-[0_6px_14px_-8px_rgba(138,106,46,0.6)]' : 'text-muted/70'}`}>
        {icon}
      </span>
      <span className={`mt-1.5 text-[0.72rem] leading-tight font-semibold ${done ? 'text-ink' : 'text-muted'}`}>{title}</span>
      {done ? (
        <span className="mt-0.5 text-[0.64rem] font-medium text-[var(--gold-ink,var(--accent-strong))]">conquistada</span>
      ) : (
        <>
          <span className="mt-0.5 text-[0.64rem] text-muted">{hint}</span>
          {progress !== undefined && (
            <span className="mt-1.5 h-1 w-10 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-[var(--lilac,var(--accent))]" style={{width: `${progress * 100}%`}} />
            </span>
          )}
        </>
      )}
    </div>
  )
}

