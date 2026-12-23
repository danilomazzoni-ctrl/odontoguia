import {findClinicMember, type Clinic} from '../data/clinics.ts'
import {guides, type Guide} from '../data/hygiene.ts'
import {parsePhase, parseProcedure, PHASES, procedures, type PhaseId, type ProcedureId} from '../data/postOp.ts'
import {practices} from '../data/practices.ts'
import {parseLocalDate} from './ics.ts'
import {readJSON, writeJSON} from './storage.ts'

/**
 * Roteiro personalizado compartilhado por link (sem banco de dados).
 * Os parâmetros da URL são apenas códigos estruturados; ao abrir o link,
 * o aparelho do paciente salva o roteiro localmente para que o atalho PWA
 * continue exibindo as recomendações do dentista.
 */

export type CarePlan = {
  posOp?: {proc: ProcedureId; fase: PhaseId}
  alivio: string[]
  higiene: string[]
  primeiraConsulta?: boolean
  retornoData?: string
  retornoHora?: string
  dentistaId?: string
  titulo?: string
  nota?: string
  savedAt?: number
}

export type PlanPreset = {
  id: string
  nome: string
  descricao: string
  plan: CarePlan
  custom?: boolean
}

export type HygieneOption = {
  id: string
  titulo: string
  resumo: string
  icone: Guide['icone']
}

const MAX_TITLE = 60
const MAX_NOTE = 140
const TIME_RE = /^\d{2}:\d{2}$/

const VALID_PRACTICE_IDS = new Set(practices.map(p => p.id))
const VALID_GUIDE_IDS = new Set(guides.map(g => g.id))

export const HYGIENE_OPTIONS: HygieneOption[] = [
  {
    id: 'timer',
    titulo: 'Timer de Escovação · 2 min',
    resumo: '30s por quadrante com guia visual',
    icone: 'brush',
  },
  ...guides.map(g => ({
    id: g.id,
    titulo: g.titulo,
    resumo: g.id === 'fio-dental'
      ? 'Passo a passo em formato de "C"'
      : `${g.itens.length} orientações práticas`,
    icone: g.icone,
  })),
]

export const findHygieneOption = (id: string) => HYGIENE_OPTIONS.find(h => h.id === id)

export function hygienePath(base: string, id: string) {
  return id === 'timer' ? `${base}/higiene` : `${base}/higiene?aba=guias&guia=${id}`
}

function validTime(value: string | undefined): string | undefined {
  if (!value || !TIME_RE.test(value)) return undefined
  const [h, m] = value.split(':').map(Number)
  if (h < 0 || h > 23 || m < 0 || m > 59) return undefined
  return value
}

function cleanText(value: string | undefined, max: number): string | undefined {
  const s = value?.trim().replace(/\s+/g, ' ')
  return s ? s.slice(0, max) : undefined
}

function uniqueIds(list: string[], valid: Set<string>): string[] {
  const out: string[] = []
  for (const raw of list) {
    const id = raw.trim()
    if (id && valid.has(id) && !out.includes(id)) out.push(id)
  }
  return out
}

export function normalizePlan(plan: CarePlan): CarePlan {
  const posOp = plan.posOp && procedures[plan.posOp.proc] && PHASES.some(p => p.id === plan.posOp!.fase)
    ? {proc: plan.posOp.proc, fase: plan.posOp.fase}
    : undefined
  const alivio = uniqueIds(plan.alivio ?? [], VALID_PRACTICE_IDS)
  const higiene = uniqueIds(plan.higiene ?? [], new Set(['timer', ...VALID_GUIDE_IDS]))
  const retornoData = plan.retornoData && parseLocalDate(plan.retornoData) ? plan.retornoData : undefined
  const retornoHora = retornoData ? validTime(plan.retornoHora) : undefined
  const dentistaId = cleanText(plan.dentistaId, 40)
  const titulo = cleanText(plan.titulo, MAX_TITLE)
  const nota = cleanText(plan.nota, MAX_NOTE)

  const out: CarePlan = {alivio, higiene}
  if (posOp) out.posOp = posOp
  if (plan.primeiraConsulta) out.primeiraConsulta = true
  if (retornoData) out.retornoData = retornoData
  if (retornoHora) out.retornoHora = retornoHora
  if (dentistaId) out.dentistaId = dentistaId
  if (titulo) out.titulo = titulo
  if (nota) out.nota = nota
  return out
}

export function isPlanEmpty(plan: CarePlan | null | undefined): boolean {
  if (!plan) return true
  return (
    !plan.posOp &&
    plan.alivio.length === 0 &&
    plan.higiene.length === 0 &&
    !plan.primeiraConsulta &&
    !plan.retornoData &&
    !plan.nota?.trim()
  )
}

export function emptyPlan(): CarePlan {
  return {alivio: [], higiene: []}
}

/* ── Codec de URL (stateless) ───────────────────────────────────────── */

export function encodePlanParams(plan: CarePlan): URLSearchParams {
  const p = normalizePlan(plan)
  const params = new URLSearchParams()
  if (p.posOp) params.set('po', `${p.posOp.proc}:${p.posOp.fase}`)
  if (p.alivio.length > 0) params.set('al', p.alivio.join(','))
  if (p.higiene.length > 0) params.set('hg', p.higiene.join(','))
  if (p.primeiraConsulta) params.set('pc', '1')
  if (p.retornoData) params.set('ret', p.retornoHora ? `${p.retornoData}T${p.retornoHora}` : p.retornoData)
  if (p.dentistaId) params.set('dr', p.dentistaId)
  if (p.titulo) params.set('t', p.titulo)
  if (p.nota) params.set('n', p.nota)
  return params
}

export function buildPlanUrl(plan: CarePlan, clinic: Clinic, origin: string, extraParams?: Record<string, string>): string {
  const params = encodePlanParams(plan)
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) params.set(k, v)
  }
  const qs = params.toString()
  return `${origin}/${clinic.slug}${qs ? `?${qs}` : ''}`
}

export function decodePlanParams(params: URLSearchParams): CarePlan | null {
  const poRaw = params.get('po')
  let posOp: CarePlan['posOp']
  if (poRaw) {
    const [rawProc, rawFase] = poRaw.split(':')
    const proc = parseProcedure(rawProc ?? null)
    if (proc) posOp = {proc, fase: parsePhase(rawFase ?? null) ?? '24h'}
  }

  const alRaw = params.get('al')
  const alivio = alRaw ? uniqueIds(alRaw.split(','), VALID_PRACTICE_IDS) : []

  const hgRaw = params.get('hg')
  const higiene = hgRaw ? uniqueIds(hgRaw.split(','), new Set(['timer', ...VALID_GUIDE_IDS])) : []

  const primeiraConsulta = params.get('pc') === '1'

  const retRaw = params.get('ret')
  let retornoData: string | undefined
  let retornoHora: string | undefined
  if (retRaw) {
    const [datePart, timePart] = retRaw.split('T')
    if (datePart && parseLocalDate(datePart)) {
      retornoData = datePart
      retornoHora = validTime(timePart)
    }
  }

  const dentistaId = cleanText(params.get('dr') ?? undefined, 40)
  const titulo = cleanText(params.get('t') ?? undefined, MAX_TITLE)
  const nota = cleanText(params.get('n') ?? undefined, MAX_NOTE)

  const plan: CarePlan = {alivio, higiene}
  if (posOp) plan.posOp = posOp
  if (primeiraConsulta) plan.primeiraConsulta = true
  if (retornoData) plan.retornoData = retornoData
  if (retornoHora) plan.retornoHora = retornoHora
  if (dentistaId) plan.dentistaId = dentistaId
  if (titulo) plan.titulo = titulo
  if (nota) plan.nota = nota

  return isPlanEmpty(plan) ? null : plan
}

/* ── Persistência local do paciente ─────────────────────────────────── */

const planKey = (slug: string) => `plano.${slug}`

export function loadSavedPlan(slug: string): CarePlan | null {
  const raw = readJSON<CarePlan | null>(planKey(slug), null)
  if (!raw || typeof raw !== 'object') return null
  const normalized = normalizePlan(raw)
  if (isPlanEmpty(normalized)) return null
  if (typeof raw.savedAt === 'number') normalized.savedAt = raw.savedAt
  return normalized
}

export function savePlan(slug: string, plan: CarePlan): void {
  const normalized = normalizePlan(plan)
  if (isPlanEmpty(normalized)) return
  writeJSON(planKey(slug), {...normalized, savedAt: Date.now()})
}

export function clearSavedPlan(slug: string): void {
  try { localStorage.removeItem(`odontoguia.${planKey(slug)}`) } catch { /* armazenamento indisponível */ }
}

/* ── Data de retorno & WhatsApp ─────────────────────────────────────── */

export type ReturnDisplay = {
  date: Date
  formatted: string
  weekday: string
  time?: string
  relative: string
  isPast: boolean
}

export function formatReturnDate(ymd: string, hora?: string): ReturnDisplay | null {
  const date = parseLocalDate(ymd)
  if (!date) return null

  const formatted = date.toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'})
  const weekday = date.toLocaleDateString('pt-BR', {weekday: 'long'})
  const time = validTime(hora)

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((date.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))

  let relative: string
  if (diffDays === 0) relative = 'Hoje'
  else if (diffDays === 1) relative = 'Amanhã'
  else if (diffDays > 1) relative = `Em ${diffDays} dias`
  else relative = diffDays === -1 ? 'Ontem' : 'Data passada'

  return {date, formatted, weekday, time, relative, isPast: diffDays < 0}
}

export function planSummaryItems(plan: CarePlan): string[] {
  const p = normalizePlan(plan)
  const items: string[] = []
  if (p.posOp) {
    const proc = procedures[p.posOp.proc]
    const faseLabel = PHASES.find(f => f.id === p.posOp!.fase)?.rotulo ?? p.posOp.fase
    items.push(`Pós-op: ${proc.rotulo} (${faseLabel})`)
  }
  for (const id of p.alivio) {
    const prac = practices.find(x => x.id === id)
    if (prac) items.push(`${prac.titulo} (${prac.minutos} min)`)
  }
  for (const id of p.higiene) {
    const opt = findHygieneOption(id)
    if (opt) items.push(opt.titulo)
  }
  if (p.primeiraConsulta) items.push('Orientações de primeira consulta')
  return items
}

export function buildPlanWhatsAppMessage(plan: CarePlan, clinic: Clinic, origin: string): string {
  const p = normalizePlan(plan)
  const url = buildPlanUrl(p, clinic, origin)
  const lines: string[] = []

  lines.push(`Olá! Separei o seu roteiro de cuidados em ${clinic.nome}:`)

  const items = planSummaryItems(p)
  if (items.length > 0) {
    lines.push('')
    for (const item of items) lines.push(`• ${item}`)
  }

  if (p.retornoData) {
    const ret = formatReturnDate(p.retornoData, p.retornoHora)
    if (ret) {
      lines.push('')
      lines.push(`Retorno: ${ret.formatted}${ret.time ? ` às ${ret.time}` : ''}`)
    }
  }

  if (p.nota) {
    lines.push('')
    lines.push(`Observação: ${p.nota}`)
  }

  const signer = findClinicMember(clinic, p.dentistaId)
  const signature = signer ? `${signer.nome} (CRO ${signer.cro}) · ${clinic.nome}` : clinic.nome

  lines.push('')
  lines.push(`Acesse pelo link: ${url}`)
  lines.push('')
  lines.push(`Qualquer dúvida, fale com a gente por aqui. — ${signature}`)

  return lines.join('\n')
}

/* ── Presets padrão e editáveis por clínica ─────────────────────────── */

export const DEFAULT_PRESETS: PlanPreset[] = [
  {
    id: 'cirurgia-bruxismo',
    nome: 'Cirurgia + Bruxismo & Fio',
    descricao: 'Pós-extração, relaxamento antes de dormir e fio dental',
    plan: {
      posOp: {proc: 'extracao', fase: '24h'},
      alivio: ['antes-de-dormir'],
      higiene: ['fio-dental'],
      titulo: 'Seu Roteiro de Recuperação',
    },
  },
  {
    id: 'pos-extracao',
    nome: 'Pós-Extração / Siso',
    descricao: 'Primeiras 24h com pausa para soltar a mandíbula',
    plan: {
      posOp: {proc: 'extracao', fase: '24h'},
      alivio: ['soltar-mandibula'],
      higiene: [],
      titulo: 'Cuidados Pós-Extração',
    },
  },
  {
    id: 'pos-implante',
    nome: 'Pós-Implante',
    descricao: 'Cuidados pós-implante e descanso noturno',
    plan: {
      posOp: {proc: 'implante', fase: '24h'},
      alivio: ['antes-de-dormir'],
      higiene: [],
      titulo: 'Cuidados do Seu Implante',
    },
  },
  {
    id: 'bruxismo-noturno',
    nome: 'Bruxismo & Placa',
    descricao: 'Relaxamento mandibular, sono e cuidados com a placa',
    plan: {
      alivio: ['soltar-mandibula', 'antes-de-dormir'],
      higiene: ['placa'],
      titulo: 'Rotina para Bruxismo',
    },
  },
  {
    id: 'higiene-completa',
    nome: 'Higiene & Fio Dental',
    descricao: 'Timer de 2 min, fio dental e escovação',
    plan: {
      alivio: [],
      higiene: ['timer', 'fio-dental', 'escovacao'],
      titulo: 'Sua Rotina de Higiene',
    },
  },
  {
    id: 'primeira-consulta',
    nome: 'Primeira Consulta Tranquila',
    descricao: 'Boas-vindas, o que levar e respiração de 2 min',
    plan: {
      alivio: ['ansiedade-pre-consulta'],
      higiene: [],
      primeiraConsulta: true,
      titulo: 'Sua Primeira Consulta',
    },
  },
]

const presetsKey = (slug: string) => `presets.${slug}`

function clonePreset(p: PlanPreset): PlanPreset {
  return {
    id: p.id,
    nome: p.nome,
    descricao: p.descricao,
    plan: normalizePlan(p.plan),
    ...(p.custom ? {custom: true} : {}),
  }
}

export function loadPresets(slug: string): PlanPreset[] {
  const stored = readJSON<PlanPreset[] | null>(presetsKey(slug), null)
  if (!Array.isArray(stored)) return DEFAULT_PRESETS.map(clonePreset)
  return stored
    .filter(p => p && typeof p.id === 'string' && typeof p.nome === 'string' && p.plan)
    .map(p => ({
      id: p.id,
      nome: p.nome,
      descricao: typeof p.descricao === 'string' ? p.descricao : '',
      plan: normalizePlan(p.plan),
      ...(p.custom ? {custom: true} : {}),
    }))
}

export function savePresets(slug: string, presets: PlanPreset[]): void {
  writeJSON(presetsKey(slug), presets.map(clonePreset))
}

export function resetPresets(slug: string): PlanPreset[] {
  try { localStorage.removeItem(`odontoguia.${presetsKey(slug)}`) } catch { /* armazenamento indisponível */ }
  return DEFAULT_PRESETS.map(clonePreset)
}
