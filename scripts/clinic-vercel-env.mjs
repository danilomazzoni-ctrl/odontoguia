#!/usr/bin/env node
/**
 * Copia CLINIC_PASSWORDS e CLINIC_AUTH_SECRET do .env local para a Vercel (Production e Preview),
 * como variáveis sensíveis, sem mostrar os valores na tela. Rode depois de `npm run clinic:password`:
 *
 *   npm run clinic:vercel
 *
 * Precisa da Vercel CLI logada e da pasta ligada ao projeto (`npx vercel link`). Depois, republique
 * o site para o servidor passar a usar as senhas novas.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const KEYS = ['CLINIC_PASSWORDS', 'CLINIC_AUTH_SECRET']

function readVar(text, key) {
  const line = text.split(/\r?\n/).find(l => l.match(new RegExp(`^\\s*${key}\\s*=`)))
  if (!line) return undefined
  let val = line.slice(line.indexOf('=') + 1).trim()
  if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) val = val.slice(1, -1)
  return val || undefined
}

const text = (await fs.readFile(path.join(root, '.env'), 'utf8').catch(() => '')).replace(/^\uFEFF/, '')
const missing = KEYS.filter(k => !readVar(text, k))
if (missing.length) {
  console.error(`Falta no .env: ${missing.join(', ')}. Rode antes: npm run clinic:password -- <slug> equipe`)
  process.exit(1)
}

let failed = false
for (const key of KEYS) {
  console.log(`\n→ ${key} (Production e Preview)`)
  const result = spawnSync(
    'npx',
    ['vercel', 'env', 'add', key, '--environment', 'production,preview', '--sensitive', '--force', '--yes'],
    {cwd: root, input: readVar(text, key), stdio: ['pipe', 'inherit', 'inherit'], shell: process.platform === 'win32'},
  )
  if (result.status !== 0) failed = true
}

if (failed) {
  console.error('\nAlguma variável não foi enviada. Confira se a Vercel CLI está logada (npx vercel whoami).')
  process.exit(1)
}
console.log('\n✓ Variáveis do painel enviadas à Vercel. Agora republique o site para valerem.')
