import {useEffect, useMemo, useState} from 'react'
import {Link} from 'react-router'
import {
  BookmarkPlus,
  Check,
  Copy,
  Eye,
  Link2,
  LogOut,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {clearLocalStats, localMonthStats, remoteAnalytics, track} from '../lib/analytics.ts'
import {messageText, quickMessages, type QuickMessage} from '../data/messages.ts'
import {
  clinicHasAbout,
  clinicHasModule,
  clinicHygieneIds,
  clinicPractices,
  clinicProcedures,
} from '../data/clinics.ts'
import {PHASES, procedures, type PhaseId, type ProcedureId} from '../data/postOp.ts'
import {
  buildPlanUrl,
  buildPlanWhatsAppMessage,
  DEFAULT_PRESETS,
  emptyPlan,
  HYGIENE_OPTIONS,
  isPlanEmpty,
  loadPresets,
  planSummaryItems,
  resetPresets,
  savePresets,
  type CarePlan,
  type PlanPreset,
} from '../lib/plan.ts'
import {ClinicAuthGate, ClinicCompactBrand} from '../components/ClinicBrand.tsx'
import {lockClinic, needsLogin, restoreClinicSession, type ClinicSession, type RestoreResult} from '../lib/clinicAuth.ts'
import {buttonClass, Header, Segmented, STROKE, WhatsGlyph} from '../components/ui.tsx'

type Tab = 'montar' | 'rapido' | 'metricas'

const ROUTE_NAMES: Record<string, string> = {
  '/': 'Início',
  '/pos-op': 'Guia Pós-Op',
  '/alivio': 'Alívio Somático',
  '/higiene': 'Higiene & Placa',
  '/primeira-consulta': 'Primeira Consulta',
  '/clinica': 'Painel da clínica',
}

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

function addDaysYmd(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Painel interno da clínica (dentista ou secretária):
 * - Montar roteiro personalizado (com presets editáveis salvos no aparelho)
 * - Envio rápido de links diretos
 * - Métricas anônimas locais / Supabase
 */
export default function ClinicPanel() {
  const {clinic, base} = useClinic()
  const origin = typeof location !== 'undefined' ? location.origin : 'https://odontoguia.app'
  const [auth, setAuth] = useState<RestoreResult | {status: 'checking'}>({status: 'checking'})
  const session: ClinicSession | null = auth.status === 'ok' ? auth.session : null
  const setSession = (next: ClinicSession | null) => setAuth(next ? {status: 'ok', session: next} : {status: 'locked'})
  const [tab, setTab] = useState<Tab>('montar')
  const [copiedKey, setCopiedKey] = useState('')
  const [version, setVersion] = useState(0)

  // A senha é conferida no servidor: ao abrir, o token salvo é validado de novo.
  useEffect(() => {
    let alive = true
    setAuth({status: 'checking'})
    void restoreClinicSession(clinic).then(result => { if (alive) setAuth(result) })
    return () => { alive = false }
  }, [clinic])

  const stats = useMemo(() => localMonthStats(clinic.slug), [clinic.slug, version])

  const flashCopy = async (key: string, text: string) => {
    await copyToClipboard(text)
    setCopiedKey(key)
    track(clinic.slug, 'copiar', `/${clinic.slug}/clinica`)
    setTimeout(() => setCopiedKey(c => (c === key ? '' : c)), 1800)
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

      <div className="px-5 pt-4">
        <ClinicCompactBrand clinic={clinic} session={session} />
      </div>

      <div className="px-5 pt-3">
        <Segmented
          label="Seções do painel"
          value={tab}
          onChange={setTab}
          size="sm"
          options={[
            {id: 'montar', label: 'Roteiro'},
            {id: 'rapido', label: 'Envio Rápido'},
            {id: 'metricas', label: 'Métricas'},
          ]}
        />
      </div>

      {tab === 'montar' && (
        <PlanComposer
          clinicSlug={clinic.slug}
          clinic={clinic}
          base={base}
          origin={origin}
          session={session}
          copiedKey={copiedKey}
          onCopy={flashCopy}
        />
      )}

      {tab === 'rapido' && (
        <QuickSendList
          clinic={clinic}
          origin={origin}
          copiedKey={copiedKey}
          onCopy={flashCopy}
        />
      )}

      {tab === 'metricas' && (
        <MetricsSection
          stats={stats}
          onReset={() => {
            clearLocalStats()
            setVersion(v => v + 1)
          }}
        />
      )}
    </main>
  )
}

/* ── Montador de Roteiro + Presets Editáveis ────────────────────────── */

function PlanComposer({
  clinicSlug,
  clinic,
  base,
  origin,
  session,
  copiedKey,
  onCopy,
}: {
  clinicSlug: string
  clinic: ReturnType<typeof useClinic>['clinic']
  base: string
  origin: string
  session: ClinicSession
  copiedKey: string
  onCopy: (key: string, text: string) => Promise<void>
}) {
  const defaultDentistId = session.role === 'member' ? session.memberId : undefined
  const loggedMember = defaultDentistId ? clinic.equipe?.find(m => m.id === defaultDentistId) : undefined
  const [presets, setPresets] = useState<PlanPreset[]>(() => loadPresets(clinicSlug))
  const [selectedPresetId, setSelectedPresetId] = useState<string>('')
  const [plan, setPlan] = useState<CarePlan>(() => ({
    ...emptyPlan(),
    ...(defaultDentistId ? {dentistaId: defaultDentistId} : {}),
  }))
  const [showPresetForm, setShowPresetForm] = useState(false)
  const [presetMode, setPresetMode] = useState<'new' | 'update'>('new')
  const [presetName, setPresetName] = useState('')
  const [presetDesc, setPresetDesc] = useState('')
  const [feedback, setFeedback] = useState('')

  const notify = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(m => (m === msg ? '' : m)), 2200)
  }

  const selectedPreset = presets.find(p => p.id === selectedPresetId)
  const presetsChanged = JSON.stringify(presets) !== JSON.stringify(DEFAULT_PRESETS)
  const summary = useMemo(() => planSummaryItems(plan), [plan])
  const empty = isPlanEmpty(plan)
  const showPosOp = clinicHasModule(clinic, 'posOp')
  const showAlivio = clinicHasModule(clinic, 'alivio')
  const showHigiene = clinicHasModule(clinic, 'higiene')
  const allowedProcs = useMemo(() => clinicProcedures(clinic), [clinic])
  const allowedPractices = useMemo(() => clinicPractices(clinic), [clinic])
  const allowedHygiene = useMemo(() => {
    const ids = clinicHygieneIds(clinic)
    return HYGIENE_OPTIONS.filter(o => ids.includes(o.id))
  }, [clinic])

  const planUrl = useMemo(() => buildPlanUrl(plan, clinic, origin), [plan, clinic, origin])
  const previewPath = useMemo(() => {
    const full = buildPlanUrl(plan, clinic, origin, {preview: '1'})
    return full.replace(origin, '')
  }, [plan, clinic, origin])
  const whatsHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(buildPlanWhatsAppMessage(plan, clinic, origin))}`,
    [plan, clinic, origin],
  )

  const applyPreset = (preset: PlanPreset) => {
    setSelectedPresetId(preset.id)
    setPlan({
      ...preset.plan,
      alivio: [...preset.plan.alivio],
      higiene: [...preset.plan.higiene],
      ...(preset.plan.posOp ? {posOp: {...preset.plan.posOp}} : {}),
      dentistaId: defaultDentistId,
    })
    setShowPresetForm(false)
  }

  const setProc = (proc: ProcedureId | null) => {
    setPlan(prev => {
      if (!proc) {
        const {posOp: _, ...rest} = prev
        return rest
      }
      return {...prev, posOp: {proc, fase: prev.posOp?.fase ?? '24h'}}
    })
  }

  const setPhase = (fase: PhaseId) => {
    setPlan(prev => (prev.posOp ? {...prev, posOp: {...prev.posOp, fase}} : prev))
  }

  const toggleAlivio = (id: string) => {
    setPlan(prev => ({
      ...prev,
      alivio: prev.alivio.includes(id) ? prev.alivio.filter(x => x !== id) : [...prev.alivio, id],
    }))
  }

  const toggleHigiene = (id: string) => {
    setPlan(prev => ({
      ...prev,
      higiene: prev.higiene.includes(id) ? prev.higiene.filter(x => x !== id) : [...prev.higiene, id],
    }))
  }

  const openSavePreset = (mode: 'new' | 'update') => {
    setPresetMode(mode)
    if (mode === 'update' && selectedPreset) {
      setPresetName(selectedPreset.nome)
      setPresetDesc(selectedPreset.descricao)
    } else {
      setPresetName(plan.titulo ?? '')
      setPresetDesc('')
    }
    setShowPresetForm(true)
  }

  const submitPreset = () => {
    const nome = presetName.trim()
    if (!nome) return
    const descricao = presetDesc.trim()
    const cleanPlan: CarePlan = {
      ...plan,
      alivio: [...plan.alivio],
      higiene: [...plan.higiene],
      ...(plan.posOp ? {posOp: {...plan.posOp}} : {}),
    }

    let next: PlanPreset[]
    if (presetMode === 'update' && selectedPreset) {
      next = presets.map(p => (p.id === selectedPreset.id ? {...p, nome, descricao, plan: cleanPlan} : p))
      notify('Modelo atualizado')
    } else {
      const id = `custom-${Date.now()}`
      next = [...presets, {id, nome, descricao, plan: cleanPlan, custom: true}]
      setSelectedPresetId(id)
      notify('Modelo salvo')
    }
    setPresets(next)
    savePresets(clinicSlug, next)
    setShowPresetForm(false)
  }

  const deleteSelectedPreset = () => {
    if (!selectedPreset) return
    const next = presets.filter(p => p.id !== selectedPreset.id)
    setPresets(next)
    savePresets(clinicSlug, next)
    setSelectedPresetId('')
    setShowPresetForm(false)
    notify('Modelo removido')
  }

  const restoreDefaultPresets = () => {
    const next = resetPresets(clinicSlug)
    setPresets(next)
    setSelectedPresetId('')
    setShowPresetForm(false)
    notify('Modelos padrão restaurados')
  }

  const clearForm = () => {
    setPlan({
      ...emptyPlan(),
      ...(defaultDentistId ? {dentistaId: defaultDentistId} : {}),
    })
    setSelectedPresetId('')
  }

  return (
    <div className="flex flex-col gap-4 px-5 pt-5 pb-8">
      <section className="text-center">
        <h2 className="font-serif text-[2.1rem] leading-tight text-ink">Montar Roteiro</h2>
        <p className="mt-0.5 text-[0.82rem] text-muted">
          Escolha um modelo ou personalize os cuidados para o paciente
        </p>
      </section>

      {/* Presets editáveis */}
      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[0.86rem] font-semibold text-ink">Modelos rápidos</h3>
          {presetsChanged && (
            <button
              type="button"
              onClick={restoreDefaultPresets}
              className="inline-flex items-center gap-1 text-[0.72rem] text-muted hover:text-ink"
            >
              <RotateCcw className="size-3.5" strokeWidth={STROKE} />
              Restaurar
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {presets.map(p => {
            const on = p.id === selectedPresetId
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                title={p.descricao || p.nome}
                className={`min-h-9 rounded-full border px-3 text-[0.78rem] font-medium transition-colors ${
                  on
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-bg text-ink hover:border-accent'
                }`}
              >
                {p.nome}
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/70 pt-3">
          <button
            type="button"
            onClick={() => openSavePreset('new')}
            disabled={empty}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-accent/55 px-2.5 text-[0.76rem] font-medium text-accent-strong hover:border-accent disabled:opacity-40"
          >
            <BookmarkPlus className="size-3.5" strokeWidth={STROKE} />
            Salvar como modelo
          </button>
          {selectedPreset && (
            <>
              <button
                type="button"
                onClick={() => openSavePreset('update')}
                disabled={empty}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[0.76rem] font-medium text-ink hover:border-accent disabled:opacity-40"
              >
                <Save className="size-3.5" strokeWidth={STROKE} />
                Atualizar
              </button>
              <button
                type="button"
                onClick={deleteSelectedPreset}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-[0.76rem] text-muted hover:text-alert-ink"
                aria-label={`Excluir modelo ${selectedPreset.nome}`}
              >
                <Trash2 className="size-3.5" strokeWidth={STROKE} />
                Excluir
              </button>
            </>
          )}
          {feedback && <span className="ml-auto text-[0.72rem] font-medium text-accent-strong">{feedback}</span>}
        </div>

        {showPresetForm && (
          <div className="mt-3 space-y-2 rounded-xl border border-accent/40 bg-accent-soft/45 p-3">
            <div className="flex items-center justify-between">
              <p className="text-[0.78rem] font-semibold text-ink">
                {presetMode === 'update' ? 'Atualizar modelo' : 'Novo modelo'}
              </p>
              <button type="button" onClick={() => setShowPresetForm(false)} className="text-muted hover:text-ink" aria-label="Fechar">
                <X className="size-4" strokeWidth={STROKE} />
              </button>
            </div>
            <input
              type="text"
              value={presetName}
              onChange={e => setPresetName(e.target.value)}
              maxLength={40}
              placeholder="Nome (ex.: Pós-siso + Bruxismo)"
              className="min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.84rem] text-ink outline-none focus:border-accent"
            />
            <input
              type="text"
              value={presetDesc}
              onChange={e => setPresetDesc(e.target.value)}
              maxLength={80}
              placeholder="Descrição curta (opcional)"
              className="min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.84rem] text-ink outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={submitPreset}
              disabled={!presetName.trim()}
              className={`${buttonClass.primary} min-h-10 w-full text-[0.82rem]`}
            >
              {presetMode === 'update' ? 'Salvar alterações' : 'Criar modelo'}
            </button>
          </div>
        )}
      </section>

      {/* 1. Pós-Op */}
      {showPosOp && (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h3 className="text-[0.86rem] font-semibold text-ink">1. Cuidados pós-procedimento</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <ChoiceChip active={!plan.posOp} onClick={() => setProc(null)} label="Sem pós-op" />
            {allowedProcs.map(id => (
              <ChoiceChip
                key={id}
                active={plan.posOp?.proc === id}
                onClick={() => setProc(id)}
                label={procedures[id].rotulo}
              />
            ))}
          </div>
          {plan.posOp && (
            <div className="mt-3 flex items-center gap-2 border-t border-line/70 pt-3">
              <span className="text-[0.76rem] text-muted">Fase:</span>
              {PHASES.map(ph => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setPhase(ph.id)}
                  className={`min-h-9 flex-1 rounded-full border text-[0.78rem] font-medium tabular transition-colors ${
                    plan.posOp?.fase === ph.id
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-bg text-muted hover:text-ink'
                  }`}
                >
                  {ph.rotulo}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Alívio Somático */}
      {showAlivio && (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h3 className="text-[0.86rem] font-semibold text-ink">2. Práticas de alívio e relaxamento</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {allowedPractices.map(p => (
              <ChoiceChip
                key={p.id}
                active={plan.alivio.includes(p.id)}
                onClick={() => toggleAlivio(p.id)}
                label={`${p.titulo} · ${p.minutos} min`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Higiene & Placa */}
      {showHigiene && (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h3 className="text-[0.86rem] font-semibold text-ink">3. Higiene, fio dental e placa</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {allowedHygiene.map(opt => (
              <ChoiceChip
                key={opt.id}
                active={plan.higiene.includes(opt.id)}
                onClick={() => toggleHigiene(opt.id)}
                label={opt.titulo}
              />
            ))}
          </div>
          <div className="mt-3 border-t border-line/70 pt-3">
            <ChoiceChip
              active={Boolean(plan.primeiraConsulta)}
              onClick={() => setPlan(prev => ({...prev, primeiraConsulta: !prev.primeiraConsulta}))}
              label="Incluir guia de Primeira Consulta"
            />
          </div>
        </section>
      )}

      {/* 4. Data do retorno e recado */}
      <section className="rounded-2xl border border-line bg-surface p-4">
        <h3 className="text-[0.86rem] font-semibold text-ink">4. Retorno e personalização</h3>
        <div className="mt-2.5 grid grid-cols-[1fr_110px] gap-2">
          <label className="flex flex-col gap-1 text-[0.74rem] text-muted">
            Data do retorno
            <input
              type="date"
              value={plan.retornoData ?? ''}
              onChange={e => setPlan(prev => ({...prev, retornoData: e.target.value || undefined}))}
              className="min-h-10 rounded-xl border border-line bg-bg px-3 text-[0.84rem] text-ink outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-[0.74rem] text-muted">
            Hora (opc.)
            <input
              type="time"
              value={plan.retornoHora ?? ''}
              disabled={!plan.retornoData}
              onChange={e => setPlan(prev => ({...prev, retornoHora: e.target.value || undefined}))}
              className="min-h-10 rounded-xl border border-line bg-bg px-2.5 text-[0.84rem] text-ink outline-none focus:border-accent disabled:opacity-45"
            />
          </label>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[7, 15, 30].map(days => (
            <button
              key={days}
              type="button"
              onClick={() => setPlan(prev => ({...prev, retornoData: addDaysYmd(days)}))}
              className="min-h-8 rounded-full border border-line bg-bg px-2.5 text-[0.74rem] text-muted hover:border-accent hover:text-ink"
            >
              +{days} dias
            </button>
          ))}
          {plan.retornoData && (
            <button
              type="button"
              onClick={() => setPlan(prev => ({...prev, retornoData: undefined, retornoHora: undefined}))}
              className="min-h-8 rounded-full px-2.5 text-[0.74rem] text-muted hover:text-ink"
            >
              Limpar data
            </button>
          )}
        </div>

        <label className="mt-3 flex flex-col gap-1 text-[0.74rem] text-muted">
          Título da página do paciente (opcional)
          <input
            type="text"
            value={plan.titulo ?? ''}
            maxLength={60}
            onChange={e => setPlan(prev => ({...prev, titulo: e.target.value || undefined}))}
            placeholder="Padrão: Seu Roteiro de Cuidados"
            className="min-h-10 rounded-xl border border-line bg-bg px-3 text-[0.84rem] text-ink outline-none focus:border-accent"
          />
        </label>

        <label className="mt-2.5 flex flex-col gap-1 text-[0.74rem] text-muted">
          Recado curto (opcional · máx 140)
          <textarea
            rows={2}
            value={plan.nota ?? ''}
            maxLength={140}
            onChange={e => setPlan(prev => ({...prev, nota: e.target.value || undefined}))}
            placeholder="Ex.: Retorno para retirada de pontos."
            className="rounded-xl border border-line bg-bg px-3 py-2 text-[0.84rem] text-ink outline-none focus:border-accent"
          />
        </label>
        <p className="mt-1.5 text-[0.7rem] text-muted">
          Não inclua nome do paciente, CPF ou receita médica no link.
        </p>

        {clinic.equipe && clinic.equipe.length > 0 && (
          <div className="mt-3 border-t border-line/70 pt-3">
            <p className="mb-2 text-[0.74rem] text-muted">Assinado por</p>
            <div className="flex flex-wrap gap-2">
              {loggedMember ? (
                <>
                  <ChoiceChip
                    active={plan.dentistaId === loggedMember.id}
                    onClick={() => setPlan(prev => ({...prev, dentistaId: loggedMember.id}))}
                    label={`${loggedMember.nomeCurto} · CRO ${loggedMember.cro}`}
                  />
                  <ChoiceChip
                    active={!plan.dentistaId}
                    onClick={() => setPlan(prev => ({...prev, dentistaId: undefined}))}
                    label="Toda a equipe"
                  />
                </>
              ) : (
                <>
                  <ChoiceChip
                    active={!plan.dentistaId}
                    onClick={() => setPlan(prev => ({...prev, dentistaId: undefined}))}
                    label="Toda a equipe"
                  />
                  {clinic.equipe.map(m => (
                    <ChoiceChip
                      key={m.id}
                      active={plan.dentistaId === m.id}
                      onClick={() => setPlan(prev => ({...prev, dentistaId: m.id}))}
                      label={`${m.nomeCurto} · CRO ${m.cro}`}
                    />
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Painel de Envio */}
      <section className="rounded-2xl border border-accent/55 bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[0.9rem] font-semibold text-ink">Link personalizado</h3>
          {!empty && (
            <button type="button" onClick={clearForm} className="text-[0.74rem] text-muted hover:text-ink">
              Limpar tudo
            </button>
          )}
        </div>

        {empty ? (
          <p className="mt-2 text-[0.82rem] text-muted">
            Selecione ao menos um cuidado, uma data de retorno ou um recado para gerar o link do paciente.
          </p>
        ) : (
          <>
            {summary.length > 0 && (
              <ul className="mt-2 space-y-1 text-[0.8rem] text-muted">
                {summary.map(item => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    <span className="text-ink">{item}</span>
                  </li>
                ))}
              </ul>
            )}

            <a
              href={whatsHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track(clinicSlug, 'whatsapp', `${base}/clinica`)}
              className={`${buttonClass.whatsapp} mt-4 w-full`}
            >
              <WhatsGlyph className="size-[18px]" />
              Enviar no WhatsApp
            </a>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onCopy('plan-link', planUrl)}
                className={`${buttonClass.outline} min-h-11 text-[0.82rem]`}
              >
                {copiedKey === 'plan-link' ? <Check className="size-4 text-accent-strong" strokeWidth={2} /> : <Link2 className="size-4 text-accent-strong" strokeWidth={STROKE} />}
                {copiedKey === 'plan-link' ? 'Link copiado!' : 'Copiar link'}
              </button>
              <button
                type="button"
                onClick={() => onCopy('plan-msg', buildPlanWhatsAppMessage(plan, clinic, origin))}
                className={`${buttonClass.outline} min-h-11 text-[0.82rem]`}
              >
                {copiedKey === 'plan-msg' ? <Check className="size-4 text-accent-strong" strokeWidth={2} /> : <Copy className="size-4 text-accent-strong" strokeWidth={STROKE} />}
                {copiedKey === 'plan-msg' ? 'Texto copiado!' : 'Copiar texto'}
              </button>
            </div>

            <Link to={previewPath} className={`${buttonClass.ghost} mt-1.5 min-h-10 w-full text-[0.82rem] text-accent-strong`}>
              <Eye className="size-4" strokeWidth={STROKE} />
              Pré-visualizar como paciente
            </Link>
          </>
        )}
      </section>
    </div>
  )
}

function ChoiceChip({active, onClick, label}: {active: boolean; onClick: () => void; label: string}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-[0.79rem] leading-tight transition-colors ${
        active
          ? 'border-accent bg-accent-soft font-medium text-ink'
          : 'border-line bg-bg text-muted hover:border-accent/50 hover:text-ink'
      }`}
    >
      {active && <Check className="size-3.5 shrink-0 text-accent-strong" strokeWidth={2.2} />}
      <span>{label}</span>
    </button>
  )
}

/* ── Envio Rápido (links diretos existentes) ────────────────────────── */

function QuickSendList({
  clinic,
  origin,
  copiedKey,
  onCopy,
}: {
  clinic: ReturnType<typeof useClinic>['clinic']
  origin: string
  copiedKey: string
  onCopy: (key: string, text: string) => Promise<void>
}) {
  const extraLinks = useMemo<QuickMessage[]>(() => {
    const out: QuickMessage[] = [
      {
        id: 'portal-recepcao',
        rotulo: 'Portal da Clínica (Recepção / QR)',
        caminho: '',
        texto: `Olá! Acesse o nosso Portal do Paciente com orientações e pausas de bem-estar: {link}\n\n— {clinica}`,
      },
    ]
    if (clinicHasAbout(clinic)) {
      out.push({
        id: 'equipe-servicos',
        rotulo: 'Equipe & Serviços',
        caminho: '/sobre',
        texto: `Olá! Conheça nossa equipe, tratamentos, horários e endereço: {link}\n\n— {clinica}`,
      })
    }
    return out
  }, [clinic])

  const allMessages = [...extraLinks, ...quickMessages]
  const whats = (m: QuickMessage) => `https://wa.me/?text=${encodeURIComponent(messageText(m, clinic, origin))}`
  return (
    <div className="px-5 pt-5 pb-8">
      <section className="text-center">
        <h2 className="font-serif text-[2.1rem] leading-tight text-ink">Envio Rápido</h2>
        <p className="mt-0.5 text-[0.82rem] text-muted">Atalhos prontos para uma única orientação</p>
      </section>
      <ul className="mt-5 flex flex-col gap-2.5">
        {allMessages.map(m => (
          <li key={m.id} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface py-2.5 pr-2.5 pl-4">
            <span className="min-w-0 flex-1 text-[0.92rem] font-medium leading-snug text-ink">{m.rotulo}</span>
            <button
              type="button"
              onClick={() => onCopy(`quick-${m.id}`, messageText(m, clinic, origin))}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-[0.78rem] font-medium transition-colors ${
                copiedKey === `quick-${m.id}`
                  ? 'border-accent bg-accent text-white'
                  : 'border-accent/60 text-accent-strong hover:border-accent'
              }`}
              aria-label={`Copiar mensagem: ${m.rotulo}`}
            >
              {copiedKey === `quick-${m.id}` ? <Check className="size-3.5" strokeWidth={2} /> : <Copy className="size-3.5" strokeWidth={STROKE} />}
              {copiedKey === `quick-${m.id}` ? 'Copiado!' : 'Copiar'}
            </button>
            <a
              href={whats(m)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track(clinic.slug, 'whatsapp', `/${clinic.slug}/clinica`)}
              className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#1FA855] text-white transition-colors hover:bg-[#1A944B]"
              aria-label={`Abrir WhatsApp com: ${m.rotulo}`}
            >
              <WhatsGlyph className="size-[18px]" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ── Métricas locais / Supabase ─────────────────────────────────────── */

function MetricsSection({
  stats,
  onReset,
}: {
  stats: ReturnType<typeof localMonthStats>
  onReset: () => void
}) {
  const month = new Date().toLocaleDateString('pt-BR', {month: 'long'})
  return (
    <section className="mx-5 mt-5 mb-8 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[0.9rem] font-semibold text-ink">
          Métricas locais <span className="font-normal text-muted">(demo · {month})</span>
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="grid size-9 place-items-center rounded-full text-muted hover:bg-accent-soft/60"
          aria-label="Zerar métricas locais"
        >
          <RotateCcw className="size-4" strokeWidth={STROKE} />
        </button>
      </div>
      <p className="mt-1 text-[0.78rem] text-muted">
        {stats.opens} aberturas neste aparelho{stats.routes[0] ? ` · ${ROUTE_NAMES[stats.routes[0].rota] ?? stats.routes[0].rota} em destaque` : ''}
      </p>
      {stats.routes.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {stats.routes.map(r => (
            <li key={r.rota} className="flex items-center gap-3 text-[0.8rem]">
              <span className="w-32 shrink-0 truncate text-ink">{ROUTE_NAMES[r.rota] ?? r.rota}</span>
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-accent-soft">
                <span className="block h-full rounded-full bg-accent" style={{width: `${(r.total / stats.routes[0].total) * 100}%`}} />
              </span>
              <span className="w-7 text-right text-muted tabular">{r.total}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[0.7rem] leading-relaxed text-muted">
        Só contamos slug, evento e rota. Nenhum dado do paciente é coletado.
        {remoteAnalytics ? ' Envio ao Supabase ativo.' : ' Pronto para Supabase (defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).'}
      </p>
    </section>
  )
}
