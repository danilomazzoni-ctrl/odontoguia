/**
 * Acesso da equipe ao painel /:slug/clinica, verificado no servidor.
 *
 * Nenhuma senha fica no código do app: o servidor guarda só hashes scrypt na variável
 * CLINIC_PASSWORDS e assina sessões com CLINIC_AUTH_SECRET (HMAC-SHA256).
 * Usado pela função da Vercel (api/clinic-auth.js) e pelo servidor de desenvolvimento
 * (plugin em vite.config.ts). Gere hashes com: npm run clinic:password
 *
 * CLINIC_PASSWORDS (JSON):
 *   {"odonto-coriolano": {"equipe": "scrypt$…", "ana-paula": "scrypt$…"}}
 *   "equipe" é a senha compartilhada da recepção; as demais chaves são ids de profissionais.
 */
import {createHash, createHmac, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto'

const SCRYPT = {N: 16384, r: 8, p: 1}
const KEY_LEN = 32
const DAY = 24 * 60 * 60
const SESSION_SHORT = 12 * 60 * 60
const SESSION_LONG = 30 * DAY
const MAX_FAILS = 8
const LOCK_WINDOW_MS = 15 * 60 * 1000

const SLUG_RE = /^[a-z0-9-]{2,60}$/
const PROFILE_RE = /^[a-z0-9_-]{1,60}$/

/* ── Senhas ───────────────────────────────────────────────────────── */

export function hashPassword(password, salt = randomBytes(16)) {
  const key = scryptSync(String(password).normalize('NFKC'), salt, KEY_LEN, SCRYPT)
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`
}

export function verifyPassword(password, stored) {
  const [alg, salt, hash] = String(stored ?? '').split('$')
  if (alg !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64url')
  const key = scryptSync(String(password).normalize('NFKC'), Buffer.from(salt, 'base64url'), expected.length, SCRYPT)
  return key.length === expected.length && timingSafeEqual(key, expected)
}

/** Hash usado quando o perfil não existe, para a resposta levar o mesmo tempo. */
const DUMMY_HASH = hashPassword('odontoguia-perfil-inexistente')

function readPasswords(env) {
  try {
    const parsed = JSON.parse(env.CLINIC_PASSWORDS || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return null
  }
}

/** Impressão digital do hash atual: trocar a senha encerra as sessões abertas com a antiga. */
const fingerprint = stored => createHash('sha256').update(String(stored)).digest('base64url').slice(0, 12)

/* ── Sessões assinadas ────────────────────────────────────────────── */

function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const mac = createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${mac}`
}

function unsign(token, secret) {
  const [body, mac] = String(token ?? '').split('.')
  if (!body || !mac) return null
  const expected = createHmac('sha256', secret).update(body).digest()
  const given = Buffer.from(mac, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

/* ── Limite de tentativas (por instância do servidor) ─────────────── */

const fails = new Map()

function blocked(key, now) {
  const entry = fails.get(key)
  if (!entry) return false
  if (now - entry.first > LOCK_WINDOW_MS) {
    fails.delete(key)
    return false
  }
  return entry.count >= MAX_FAILS
}

function registerFail(key, now) {
  const entry = fails.get(key)
  if (!entry || now - entry.first > LOCK_WINDOW_MS) fails.set(key, {count: 1, first: now})
  else entry.count++
  if (fails.size > 5000) fails.clear()
}

/* ── Rotas ────────────────────────────────────────────────────────── */

const reply = (status, json) => ({status, json})

/**
 * Trata {action: 'login', slug, profile, password, remember} e {action: 'verify', slug, token}.
 * Devolve {status, json}; quem chama escreve a resposta HTTP.
 */
export function handleClinicAuth(body, ip, env, now = Date.now()) {
  const secret = env.CLINIC_AUTH_SECRET
  const table = readPasswords(env)
  if (!secret || secret.length < 32 || !table) {
    return reply(503, {erro: 'nao-configurado', mensagem: 'O acesso das clínicas ainda não foi configurado no servidor.'})
  }

  const action = body?.action
  const slug = String(body?.slug ?? '')
  if (!SLUG_RE.test(slug)) return reply(400, {erro: 'pedido-invalido'})

  if (action === 'login') {
    const profile = String(body?.profile ?? '')
    const password = body?.password
    if (!PROFILE_RE.test(profile) || typeof password !== 'string' || !password || password.length > 200) {
      return reply(400, {erro: 'pedido-invalido'})
    }
    const key = `${ip}|${slug}`
    if (blocked(key, now)) return reply(429, {erro: 'muitas-tentativas', mensagem: 'Muitas tentativas. Aguarde alguns minutos.'})

    const stored = table[slug]?.[profile]
    const ok = verifyPassword(password, stored ?? DUMMY_HASH) && Boolean(stored)
    if (!ok) {
      registerFail(key, now)
      return reply(401, {erro: 'senha-incorreta'})
    }
    fails.delete(key)
    const role = profile === 'equipe' ? 'team' : 'member'
    const exp = Math.floor(now / 1000) + (body?.remember ? SESSION_LONG : SESSION_SHORT)
    const token = sign({s: slug, p: profile, f: fingerprint(stored), e: exp}, secret)
    return reply(200, {token, role, memberId: role === 'member' ? profile : undefined, exp})
  }

  if (action === 'verify') {
    const payload = unsign(body?.token, secret)
    if (!payload || payload.s !== slug || typeof payload.e !== 'number' || payload.e * 1000 < now) {
      return reply(401, {erro: 'sessao-invalida'})
    }
    const stored = table[slug]?.[payload.p]
    if (!stored || fingerprint(stored) !== payload.f) return reply(401, {erro: 'sessao-invalida'})
    const role = payload.p === 'equipe' ? 'team' : 'member'
    return reply(200, {role, memberId: role === 'member' ? payload.p : undefined, exp: payload.e})
  }

  return reply(400, {erro: 'pedido-invalido'})
}

/** Lê o IP de quem chamou (atrás do proxy da Vercel). */
export function clientIp(headers, socket) {
  const forwarded = String(headers?.['x-forwarded-for'] ?? '').split(',')[0].trim()
  return forwarded || headers?.['x-real-ip'] || socket?.remoteAddress || ''
}
