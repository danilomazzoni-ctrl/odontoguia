import {defineConfig, loadEnv, type Plugin} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Em desenvolvimento, atende POST /api/clinic-auth com a mesma lógica da função da Vercel
 * (server/clinic-auth.mjs), lendo CLINIC_PASSWORDS e CLINIC_AUTH_SECRET do .env local.
 */
function clinicAuthDev(env: Record<string, string>): Plugin {
  return {
    name: 'clinic-auth-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/clinic-auth', (req, res) => {
        const send = (status: number, json: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(JSON.stringify(json))
        }
        if (req.method !== 'POST') return send(405, {erro: 'metodo-nao-permitido'})
        let raw = ''
        req.on('data', (chunk: Uint8Array) => { raw += new TextDecoder().decode(chunk) })
        req.on('end', async () => {
          let body: unknown = {}
          try { body = JSON.parse(raw || '{}') } catch { /* corpo inválido */ }
          const {clientIp, handleClinicAuth} = await import('./server/clinic-auth.mjs')
          const {status, json} = handleClinicAuth(body, clientIp(req.headers as Record<string, unknown>, req.socket), env)
          send(status, json)
        })
      })
    },
  }
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), tailwindcss(), clinicAuthDev(env)],
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 900,
    },
  }
})
