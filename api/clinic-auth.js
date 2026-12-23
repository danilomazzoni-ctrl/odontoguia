/**
 * Função da Vercel: POST /api/clinic-auth
 * Login e verificação de sessão do painel da clínica. A lógica fica em server/clinic-auth.mjs.
 * Variáveis de ambiente: CLINIC_PASSWORDS e CLINIC_AUTH_SECRET (veja o README).
 */
import {clientIp, handleClinicAuth} from '../server/clinic-auth.mjs'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({erro: 'metodo-nao-permitido'})
  }
  let body = req.body ?? {}
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { body = {} }
  }
  const {status, json} = handleClinicAuth(body, clientIp(req.headers, req.socket), process.env)
  return res.status(status).json(json)
}
