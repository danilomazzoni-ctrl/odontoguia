/**
 * Analytics leve e anônimo: só slug, evento e rota (sem nome, telefone, prontuário ou
 * qualquer dado clínico). No modo demo os eventos ficam no localStorage; com
 * VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY definidos, também vão para a tabela
 * `aberturas` do Supabase (ver supabase/migrations/001_aberturas.sql).
 */

export type AnalyticsEvent = 'abertura' | 'whatsapp' | 'agenda' | 'avaliacao' | 'play' | 'conclusao' | 'ics' | 'copiar'

type Entry = {slug: string; evento: AnalyticsEvent; rota: string; t: number}

const KEY = 'odontoguia.analytics.v1'
const MAX = 2000

const env = import.meta.env
const SUPABASE_URL = (env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '')
const SUPABASE_KEY = env.VITE_SUPABASE_ANON_KEY as string | undefined
const SUPABASE_TABLE = (env.VITE_SUPABASE_TABLE as string | undefined) || 'aberturas'

export const remoteAnalytics = Boolean(SUPABASE_URL && SUPABASE_KEY)

/**
 * Cabeçalhos do Supabase. A chave nova (sb_publishable_…) vai só em `apikey`; a antiga (anon, um JWT
 * que começa com "eyJ") também precisa de `Authorization: Bearer`.
 */
function supabaseHeaders(): Record<string, string> {
  const key = SUPABASE_KEY ?? ''
  return {apikey: key, ...(key.startsWith('eyJ') ? {Authorization: `Bearer ${key}`} : {}), 'Content-Type': 'application/json'}
}

function readAll(): Entry[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Entry[]) : []
  } catch {
    return []
  }
}

/** Rota sem query string nem fragmento, para nunca carregar parâmetros na métrica. */
const cleanRoute = (rota: string) => rota.split(/[?#]/)[0] || '/'

export function track(slug: string, evento: AnalyticsEvent, rota: string) {
  const entry: Entry = {slug, evento, rota: cleanRoute(rota), t: Date.now()}
  try {
    const all = readAll()
    all.push(entry)
    localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX)))
  } catch { /* armazenamento indisponível: segue sem métrica local */ }
  if (remoteAnalytics) {
    void fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}`, {
      method: 'POST',
      keepalive: true,
      headers: {...supabaseHeaders(), Prefer: 'return=minimal'},
      body: JSON.stringify({slug: entry.slug, evento: entry.evento, rota: entry.rota}),
    }).catch(() => { /* rede indisponível: a métrica local já foi gravada */ })
  }
}

export type RouteCount = {rota: string; total: number}

/** Aberturas por rota no mês corrente (métricas locais do aparelho, modo demo). */
export function localMonthStats(slug: string) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const month = readAll().filter(e => e.slug === slug && e.t >= start)
  const opens = month.filter(e => e.evento === 'abertura')
  const byRoute = new Map<string, number>()
  for (const e of opens) {
    const rota = e.rota.replace(`/${slug}`, '') || '/'
    byRoute.set(rota, (byRoute.get(rota) ?? 0) + 1)
  }
  const byEvent = new Map<AnalyticsEvent, number>()
  for (const e of month) byEvent.set(e.evento, (byEvent.get(e.evento) ?? 0) + 1)
  const routes: RouteCount[] = [...byRoute.entries()].map(([rota, total]) => ({rota, total})).sort((a, b) => b.total - a.total)
  return {opens: opens.length, routes, byEvent}
}

export function clearLocalStats() {
  try { localStorage.removeItem(KEY) } catch { /* nada a limpar */ }
}

export type PatientUsage = {viramRoteiro: number; viramCuidados: number; pausas: number}

/**
 * "Como os pacientes usam": totais anônimos do mês, lidos do Supabase pela função
 * resumo_pacientes (supabase/migrations/002_resumo_pacientes.sql), que devolve só contagens.
 * Sem Supabase configurado, devolve null e o painel esconde o cartão.
 */
export async function fetchPatientUsage(slug: string, from: Date, to: Date): Promise<PatientUsage | null> {
  if (!remoteAnalytics) return null
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/resumo_pacientes`, {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify({p_slug: slug, p_inicio: from.toISOString(), p_fim: to.toISOString()}),
    })
    if (!res.ok) return null
    const rows = (await res.json()) as {viram_roteiro?: number; viram_cuidados?: number; pausas?: number}[]
    const row = Array.isArray(rows) ? rows[0] : undefined
    if (!row) return null
    return {viramRoteiro: Number(row.viram_roteiro) || 0, viramCuidados: Number(row.viram_cuidados) || 0, pausas: Number(row.pausas) || 0}
  } catch {
    return null
  }
}
