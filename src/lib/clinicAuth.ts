import type {Clinic} from '../data/clinics.ts'

/**
 * Sessão do painel da clínica. A senha é conferida no servidor (/api/clinic-auth); o app só
 * guarda o token assinado que ele devolve, e confere esse token de novo a cada abertura.
 * Clínicas de demonstração usam uma senha pública, conferida aqui mesmo.
 */

export type ClinicSession = {
  role: 'member' | 'team'
  memberId?: string
}

/** Perfil da senha compartilhada da recepção (as demais são ids de profissionais). */
export const TEAM_PROFILE = 'equipe'

type Stored = {token?: string; demo?: true; role: ClinicSession['role']; memberId?: string; exp: number}

export type RestoreResult =
  | {status: 'ok'; session: ClinicSession}
  | {status: 'locked'; notice?: string}

export type LoginResult = {ok: true; session: ClinicSession} | {ok: false; erro: string}

const authKey = (slug: string) => `odontoguia.auth.${slug}`
const nowSec = () => Math.floor(Date.now() / 1000)

const isDemoLogin = (clinic: Clinic) => Boolean(clinic.isDemo && clinic.senhaDemo)

/** Profissionais com login próprio (a senha mora só no servidor). */
export const membersWithLogin = (clinic: Clinic) => (clinic.equipe ?? []).filter(m => m.login)

/** O painel desta clínica pede senha? */
export function needsLogin(clinic: Clinic): boolean {
  return isDemoLogin(clinic) || Boolean(clinic.loginEquipe) || membersWithLogin(clinic).length > 0
}

function read(slug: string): Stored | null {
  try {
    const raw = localStorage.getItem(authKey(slug)) ?? sessionStorage.getItem(authKey(slug))
    return raw ? (JSON.parse(raw) as Stored) : null
  } catch {
    return null
  }
}

function write(slug: string, stored: Stored, remember: boolean) {
  try {
    const value = JSON.stringify(stored)
    if (remember) {
      localStorage.setItem(authKey(slug), value)
      sessionStorage.removeItem(authKey(slug))
    } else {
      sessionStorage.setItem(authKey(slug), value)
      localStorage.removeItem(authKey(slug))
    }
  } catch { /* segue desbloqueado só nesta tela */ }
}

export function lockClinic(slug: string) {
  try {
    localStorage.removeItem(authKey(slug))
    sessionStorage.removeItem(authKey(slug))
  } catch { /* armazenamento indisponível */ }
}

async function callAuth(body: Record<string, unknown>): Promise<{status: number; json: Record<string, unknown>}> {
  const res = await fetch('/api/clinic-auth', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  let json: Record<string, unknown> = {}
  try { json = await res.json() } catch { /* resposta sem JSON */ }
  return {status: res.status, json}
}

const sessionFrom = (json: Record<string, unknown>): ClinicSession =>
  json.role === 'member' && typeof json.memberId === 'string' ? {role: 'member', memberId: json.memberId} : {role: 'team'}

export async function loginClinic(clinic: Clinic, profile: string, password: string, remember: boolean): Promise<LoginResult> {
  if (isDemoLogin(clinic)) {
    if (password !== clinic.senhaDemo) return {ok: false, erro: 'Senha incorreta. Confira e tente novamente.'}
    write(clinic.slug, {demo: true, role: 'team', exp: nowSec() + 30 * 86400}, remember)
    return {ok: true, session: {role: 'team'}}
  }
  try {
    const {status, json} = await callAuth({action: 'login', slug: clinic.slug, profile, password, remember})
    if (status === 200 && typeof json.token === 'string') {
      const session = sessionFrom(json)
      write(clinic.slug, {token: json.token, role: session.role, memberId: session.memberId, exp: Number(json.exp) || nowSec() + 43200}, remember)
      return {ok: true, session}
    }
    if (status === 401) return {ok: false, erro: 'Senha incorreta para o perfil selecionado. Confira e tente novamente.'}
    if (status === 429) return {ok: false, erro: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'}
    if (status === 503) return {ok: false, erro: 'O acesso desta clínica ainda não foi configurado no servidor.'}
    return {ok: false, erro: 'Não foi possível entrar agora. Tente novamente em instantes.'}
  } catch {
    return {ok: false, erro: 'Sem conexão com o servidor. Verifique a internet e tente de novo.'}
  }
}

/** Retoma a sessão salva, conferindo o token no servidor (trocar a senha encerra sessões antigas). */
export async function restoreClinicSession(clinic: Clinic): Promise<RestoreResult> {
  if (!needsLogin(clinic)) return {status: 'ok', session: {role: 'team'}}
  const stored = read(clinic.slug)
  if (!stored || stored.exp < nowSec()) {
    if (stored) lockClinic(clinic.slug)
    return {status: 'locked'}
  }
  if (stored.demo) {
    return isDemoLogin(clinic) ? {status: 'ok', session: {role: 'team'}} : {status: 'locked'}
  }
  try {
    const {status, json} = await callAuth({action: 'verify', slug: clinic.slug, token: stored.token})
    if (status === 200) return {status: 'ok', session: sessionFrom(json)}
    lockClinic(clinic.slug)
    return {status: 'locked', notice: status === 401 ? 'Sua sessão terminou. Entre de novo.' : undefined}
  } catch {
    return {status: 'locked', notice: 'Sem conexão para confirmar o acesso. Verifique a internet.'}
  }
}
