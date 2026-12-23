/**
 * Histórico de envios do painel, só no aparelho da clínica (localStorage).
 * Guarda o que foi enviado (modelo, orientação, conteúdo do roteiro), por qual canal e quando.
 * Nunca guarda paciente: nada de nome, telefone ou recado. É a base das Métricas de uso
 * e dos atalhos "Mais enviados" e "Enviado há 2 min".
 */

export type SendKind = 'roteiro' | 'rapido'
export type SendChannel = 'whatsapp' | 'copiar' | 'compartilhar' | 'qr'

export type SendEntry = {
  slug: string
  tipo: SendKind
  /** Id do modelo ('personalizado' quando montado na hora) ou da mensagem rápida. */
  item: string
  /** Nome exibido no momento do envio (ex.: "Pós-extração"). */
  nome: string
  /** Conteúdo do roteiro em códigos: po:extracao, al:soltar-mandibula, hg:timer, pc, ret:7. */
  itens?: string[]
  canal: SendChannel
  t: number
}

const KEY = 'odontoguia.envios.v1'
const MAX = 3000
/** Dois envios do mesmo item em até 10 minutos contam como um paciente só (copiar + WhatsApp). */
const SAME_PATIENT_MS = 10 * 60 * 1000
/** Estimativa de minutos de explicação poupados por orientação enviada. */
export const MINUTES_PER_ORIENTATION = 4

const DAY_MS = 24 * 60 * 60 * 1000

function readAll(): SendEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as SendEntry[]) : []
    return Array.isArray(list) ? list.filter(e => e && typeof e.t === 'number' && typeof e.slug === 'string') : []
  } catch {
    return []
  }
}

export function readSends(slug: string): SendEntry[] {
  return readAll().filter(e => e.slug === slug)
}

export function logSend(entry: Omit<SendEntry, 't'>): SendEntry {
  const full: SendEntry = {...entry, t: Date.now()}
  try {
    const all = readAll()
    all.push(full)
    localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX)))
  } catch { /* armazenamento indisponível: segue sem histórico */ }
  return full
}

export function clearSends(slug: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(readAll().filter(e => e.slug !== slug)))
  } catch { /* nada a limpar */ }
}

/** Remove repetições do mesmo item em sequência curta (o mesmo paciente). */
export function distinctSends(list: SendEntry[]): SendEntry[] {
  const sorted = [...list].sort((a, b) => a.t - b.t)
  const lastByItem = new Map<string, number>()
  const out: SendEntry[] = []
  for (const e of sorted) {
    const key = `${e.tipo}:${e.item}:${(e.itens ?? []).join(',')}`
    const last = lastByItem.get(key)
    lastByItem.set(key, e.t)
    if (last !== undefined && e.t - last < SAME_PATIENT_MS) continue
    out.push(e)
  }
  return out
}

/** Quantas vezes cada mensagem rápida foi enviada (para "Mais enviados"). */
export function quickCounts(slug: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const e of distinctSends(readSends(slug).filter(e => e.tipo === 'rapido'))) {
    counts.set(e.item, (counts.get(e.item) ?? 0) + 1)
  }
  return counts
}

/** Último envio de cada mensagem rápida (para o aviso "Enviado há 2 min"). */
export function lastQuickSends(slug: string): Map<string, number> {
  const last = new Map<string, number>()
  for (const e of readSends(slug)) if (e.tipo === 'rapido') last.set(e.item, Math.max(last.get(e.item) ?? 0, e.t))
  return last
}

/** "agora", "há 2 min", "há 1 h". */
export function agoLabel(t: number, now = Date.now()): string {
  const min = Math.floor((now - t) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  return `há ${Math.floor(min / 60)} h`
}

/** Itens que o dentista costuma juntar a um procedimento (aprende com os próprios roteiros). */
export function companionsFor(slug: string, proc: string, minRoteiros = 2): string[] {
  const roteiros = readSends(slug).filter(e => e.tipo === 'roteiro' && e.itens?.includes(`po:${proc}`))
  const unique = distinctSends(roteiros)
  if (unique.length < minRoteiros) return []
  const counts = new Map<string, number>()
  for (const e of unique) for (const code of e.itens ?? []) if (!code.startsWith('po:')) counts.set(code, (counts.get(code) ?? 0) + 1)
  return [...counts.entries()]
    .filter(([, n]) => n / unique.length >= 0.5)
    .sort((a, b) => b[1] - a[1])
    .map(([code]) => code)
}

/* ── Métricas de uso ────────────────────────────────────────────────── */

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Segunda-feira 00:00 da semana de `d`. */
function weekStart(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = out.getDay()
  out.setDate(out.getDate() - (dow === 0 ? 6 : dow - 1))
  return out
}

export type HeatDay = {date: string; dow: number; count: number; future: boolean}
export type UsageStats = {
  monthLabel: string
  isCurrentMonth: boolean
  orientados: number
  orientadosPrev: number
  roteiros: number
  roteirosPrev: number
  rapidos: number
  rapidosPrev: number
  avaliacoes: number
  avaliacoesPrev: number
  diasComUso: number
  diasUteis: number
  minutosPoupados: number
  top: {nome: string; total: number}[]
  porDia: {dow: number; total: number}[]
  semanas: HeatDay[][]
  sequenciaSemanas: number
  roteirosTotal: number
  usouQr: boolean
  codigosUsados: Set<string>
  primeiroUso?: number
}

/**
 * Resumo de um mês (0 = mês atual, 1 = anterior…). `weekdays` são os dias de atendimento
 * (0 = domingo), usados no mapa de ritmo e no "dias com uso".
 */
export function usageStats(slug: string, monthsBack: number, weekdays: number[], now = new Date()): UsageStats {
  const all = distinctSends(readSends(slug))
  const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1)
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  const prevStart = new Date(start.getFullYear(), start.getMonth() - 1, 1)
  const isCurrentMonth = monthsBack === 0

  const inRange = (from: Date, to: Date) => all.filter(e => e.t >= from.getTime() && e.t < to.getTime())
  const month = inRange(start, end)
  const prev = inRange(prevStart, start)
  const count = (list: SendEntry[], pred: (e: SendEntry) => boolean) => list.filter(pred).length
  const isRoteiro = (e: SendEntry) => e.tipo === 'roteiro'
  const isRapido = (e: SendEntry) => e.tipo === 'rapido' && e.canal !== 'qr'
  const isAvaliacao = (e: SendEntry) => e.item === 'avaliar'
  const isOrientacao = (e: SendEntry) => e.canal !== 'qr'

  // Dias úteis do mês (até hoje, no mês atual) e dias em que houve envio.
  const lastDay = isCurrentMonth ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : end
  let diasUteis = 0
  for (let d = new Date(start); d < lastDay; d.setDate(d.getDate() + 1)) if (weekdays.includes(d.getDay())) diasUteis++
  const diasComUso = new Set(month.map(e => ymd(new Date(e.t)))).size

  // Mais enviados (pelo nome exibido).
  const byName = new Map<string, number>()
  for (const e of month) if (isOrientacao(e)) byName.set(e.nome, (byName.get(e.nome) ?? 0) + 1)
  const top = [...byName.entries()].map(([nome, total]) => ({nome, total})).sort((a, b) => b.total - a.total).slice(0, 5)

  // Por dia da semana.
  const byDow = new Map<number, number>()
  for (const e of month) if (isOrientacao(e)) byDow.set(new Date(e.t).getDay(), (byDow.get(new Date(e.t).getDay()) ?? 0) + 1)
  const porDia = weekdays.map(dow => ({dow, total: byDow.get(dow) ?? 0}))

  // Mapa de ritmo: 12 semanas terminando no fim do mês escolhido (ou hoje).
  const anchor = isCurrentMonth ? now : new Date(end.getTime() - DAY_MS)
  const firstWeek = weekStart(anchor)
  firstWeek.setDate(firstWeek.getDate() - 7 * 11)
  const byDate = new Map<string, number>()
  for (const e of all) if (isOrientacao(e)) byDate.set(ymd(new Date(e.t)), (byDate.get(ymd(new Date(e.t))) ?? 0) + 1)
  const todayKey = ymd(now)
  const semanas: HeatDay[][] = []
  for (let w = 0; w < 12; w++) {
    const days: HeatDay[] = []
    for (let k = 0; k < 7; k++) {
      const d = new Date(firstWeek)
      d.setDate(firstWeek.getDate() + w * 7 + k)
      if (!weekdays.includes(d.getDay())) continue
      const key = ymd(d)
      days.push({date: key, dow: d.getDay(), count: byDate.get(key) ?? 0, future: key > todayKey})
    }
    semanas.push(days)
  }

  // Semanas seguidas com pelo menos um envio, contando a atual se já houver envio nela.
  let sequenciaSemanas = 0
  const thisWeek = weekStart(now)
  const hasInWeek = (ws: Date) => {
    const we = new Date(ws)
    we.setDate(ws.getDate() + 7)
    return all.some(e => e.t >= ws.getTime() && e.t < we.getTime())
  }
  const cursor = new Date(thisWeek)
  if (!hasInWeek(cursor)) cursor.setDate(cursor.getDate() - 7)
  while (hasInWeek(cursor) && sequenciaSemanas < 520) {
    sequenciaSemanas++
    cursor.setDate(cursor.getDate() - 7)
  }

  const orientados = count(month, isOrientacao)
  const codigosUsados = new Set<string>()
  for (const e of all) for (const c of e.itens ?? []) codigosUsados.add(c)
  for (const e of all) if (e.tipo === 'rapido') codigosUsados.add(`rapido:${e.item}`)

  return {
    monthLabel: start.toLocaleDateString('pt-BR', {month: 'long', year: start.getFullYear() === now.getFullYear() ? undefined : 'numeric'}),
    isCurrentMonth,
    orientados,
    orientadosPrev: count(prev, isOrientacao),
    roteiros: count(month, isRoteiro),
    roteirosPrev: count(prev, isRoteiro),
    rapidos: count(month, isRapido),
    rapidosPrev: count(prev, isRapido),
    avaliacoes: count(month, isAvaliacao),
    avaliacoesPrev: count(prev, isAvaliacao),
    diasComUso,
    diasUteis,
    minutosPoupados: orientados * MINUTES_PER_ORIENTATION,
    top,
    porDia,
    semanas,
    sequenciaSemanas,
    roteirosTotal: count(all, isRoteiro),
    usouQr: all.some(e => e.canal === 'qr'),
    codigosUsados,
    primeiroUso: all[0]?.t,
  }
}

/** Roteiros enviados nos últimos 7 dias (saudação do painel). */
export function roteirosThisWeek(slug: string, now = Date.now()): number {
  return distinctSends(readSends(slug)).filter(e => e.tipo === 'roteiro' && e.t >= now - 7 * DAY_MS).length
}
