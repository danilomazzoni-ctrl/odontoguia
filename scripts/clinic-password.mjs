#!/usr/bin/env node
/**
 * Cria ou troca a senha de um perfil do painel da clínica, sem gravar a senha em lugar nenhum:
 * só o hash scrypt vai para CLINIC_PASSWORDS no .env local (e é impresso para colar na Vercel).
 *
 *   npm run clinic:password -- odonto-coriolano equipe          # pede a senha sem mostrar
 *   npm run clinic:password -- odonto-coriolano ana-paula
 *   npm run clinic:password -- odonto-coriolano juliana --remover
 *   npm run clinic:password -- --listar
 *
 * "equipe" é a senha compartilhada da recepção; os outros perfis são ids de profissionais
 * (campo id em src/data/clinics.ts, com login: true). Também cria CLINIC_AUTH_SECRET se faltar.
 * Trocar a senha encerra as sessões abertas daquele perfil.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {hashPassword} from '../server/clinic-auth.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const envFile = path.join(root, '.env')

async function readEnvLines() {
  try {
    return (await fs.readFile(envFile, 'utf8')).split(/\r?\n/)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

function getVar(lines, key) {
  const line = lines.find(l => l.match(new RegExp(`^\\s*${key}\\s*=`)))
  if (!line) return undefined
  let val = line.slice(line.indexOf('=') + 1).trim()
  if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) val = val.slice(1, -1)
  return val
}

function setVar(lines, key, value) {
  const out = lines.filter(l => !l.match(new RegExp(`^\\s*${key}\\s*=`)))
  while (out.length && out[out.length - 1] === '') out.pop()
  out.push(`${key}='${value}'`)
  return out
}

/** Lê a senha no terminal sem ecoar os caracteres. */
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const {stdin, stdout} = process
    if (!stdin.isTTY) {
      let data = ''
      stdin.setEncoding('utf8')
      stdin.on('data', c => { data += c })
      stdin.on('end', () => resolve(data.replace(/\r?\n$/, '')))
      return
    }
    stdout.write(question)
    let value = ''
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    const onData = ch => {
      if (ch === '\u0003') { stdin.setRawMode(false); stdout.write('\n'); reject(new Error('Cancelado.')); return }
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(false)
        stdin.pause()
        stdin.off('data', onData)
        stdout.write('\n')
        resolve(value)
        return
      }
      if (ch === '\u007f' || ch === '\b') { value = value.slice(0, -1); return }
      value += ch
    }
    stdin.on('data', onData)
  })
}

async function main() {
  const args = process.argv.slice(2)
  const lines = await readEnvLines()
  const table = JSON.parse(getVar(lines, 'CLINIC_PASSWORDS') || '{}')

  if (args.includes('--listar')) {
    for (const [slug, profiles] of Object.entries(table)) console.log(`${slug}: ${Object.keys(profiles).join(', ')}`)
    if (!Object.keys(table).length) console.log('Nenhuma senha configurada no .env.')
    return
  }

  const [slug, profile] = args.filter(a => !a.startsWith('--'))
  if (!slug || !profile || !/^[a-z0-9-]{2,60}$/.test(slug) || !/^[a-z0-9_-]{1,60}$/.test(profile)) {
    console.error('Uso: npm run clinic:password -- <slug-da-clinica> <equipe|id-do-profissional> [--remover]')
    process.exit(1)
  }

  if (args.includes('--remover')) {
    if (table[slug]) delete table[slug][profile]
    if (table[slug] && !Object.keys(table[slug]).length) delete table[slug]
  } else {
    const password = await askHidden(`Nova senha para ${slug} / ${profile}: `)
    if (password.length < 8) {
      console.error('Use ao menos 8 caracteres (de preferência uma frase curta).')
      process.exit(1)
    }
    const again = process.stdin.isTTY ? await askHidden('Repita a senha: ') : password
    if (again !== password) {
      console.error('As senhas não conferem.')
      process.exit(1)
    }
    table[slug] = {...table[slug], [profile]: hashPassword(password)}
  }

  let next = setVar(lines, 'CLINIC_PASSWORDS', JSON.stringify(table))
  if (!getVar(lines, 'CLINIC_AUTH_SECRET')) next = setVar(next, 'CLINIC_AUTH_SECRET', randomBytes(36).toString('base64url'))
  await fs.writeFile(envFile, next.join('\n') + '\n')

  console.log(`\n✓ .env atualizado (${slug}: ${Object.keys(table[slug] ?? {}).join(', ') || 'sem perfis'}).`)
  console.log('\nNa Vercel (Settings → Environment Variables), defina CLINIC_PASSWORDS com este valor:\n')
  console.log(JSON.stringify(table))
  console.log('\ne CLINIC_AUTH_SECRET com o valor que está no seu .env (uma vez só; não precisa trocar).')
}

main().catch(err => {
  console.error(`Erro: ${err.message}`)
  process.exit(1)
})
