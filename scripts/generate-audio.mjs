#!/usr/bin/env node
/**
 * Gera os MP3 das práticas do Alívio Somático: public/audio/<id>.mp3
 * (e public/audio/pausa-silencio-<2..5>.mp3, uma por duração).
 *
 * Roda só no build/offline, nunca a cada play do paciente: as chaves ficam no .env local
 * e não chegam ao navegador. Adaptado de Fractal-Apk/scripts/generate-voice.mjs
 * (Azure AI Speech / Gemini TTS, recorte de silêncio, normalização e conversão por ffmpeg).
 *
 * Como cada arquivo é montado:
 *   - lê os roteiros de src/data/practices.ts e a linha do tempo de src/audio/timeline.ts
 *     (os mesmos que o player usa, então voz e animação andam juntas);
 *   - a fala de cada etapa entra logo no início da etapa;
 *   - as deixas curtas ("Inspire pelo nariz", "Solte devagar"…) entram no início de cada fase
 *     dos primeiros ciclos marcados em `deixas`, quando não atropelam uma fala;
 *   - o resto é silêncio, e o arquivo tem exatamente a duração da prática.
 *
 * Uso:
 *   npm run audio:generate                       # todas as práticas (pula as que não mudaram)
 *   npm run audio:generate -- soltar-mandibula   # só uma (ou várias, separadas por espaço)
 *   npm run audio:generate -- --dry-run          # mostra o plano, sem chamar a API
 *   npm run audio:generate -- --provider=gemini --voice=Achernar   # voz definitiva planejada (TTS Gemini)
 *   npm run audio:generate -- --voice=pt-BR-YaraNeural --force     # voz padrão temporária (Azure, calma/serena/lenta)
 *
 * Variáveis (.env): AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (padrão brazilsouth),
 *                   GEMINI_API_KEY ou GEMINI_API_KEYS (separadas por vírgula), FFMPEG_PATH.
 */
import fs from 'node:fs/promises'
import {existsSync, mkdirSync, statSync} from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath, pathToFileURL} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outRoot = path.join(root, 'public', 'audio')
const cacheRoot = path.join(root, 'scripts', '.cache', 'tts')
const jobsFile = path.join(cacheRoot, 'jobs.json')

const SAMPLE_RATE = 24000
/** Pausa entre uma fala e outra que se encostariam. */
const GAP = 0.3
/** A fala entra um instante depois do início da etapa (o sino/som guia vem antes). */
const LEAD_IN = 0.6
const FIRST_LEAD_IN = 1.0

/** Vozes pt-BR do Azure (a primeira é a padrão temporária; no futuro a voz será Achernar no Gemini TTS). */
const AZURE_VOICES = ['pt-BR-YaraNeural', 'pt-BR-FranciscaNeural', 'pt-BR-AntonioNeural', 'pt-BR-ThalitaMultilingualNeural']
const AZURE_STYLES = {'pt-BR-FranciscaNeural': 'calm'}
/** Versão dos ajustes de prosódia do Azure (entra no cache para invalidar clipes antigos). */
const AZURE_PROSODY_VERSION = 'yara-serena-v1'
const GEMINI_DEFAULT_VOICE = 'Achernar'
/** Práticas lidas mais devagar e mais baixo. */
const NIGHT = new Set(['antes-de-dormir'])
/** Equalização leve e quente, a mesma família do Fractal (sem a queda de volume). */
const WARM_FILTER = 'highpass=f=70,bass=g=2.5:f=140:w=0.7,treble=g=-1.5:f=7000,alimiter=limit=0.89'

/* ── Ambiente e argumentos ─────────────────────────────────────────── */

async function loadDotEnv() {
  for (const name of ['.env', '.env.local', '.env.txt']) {
    let raw
    try {
      raw = await fs.readFile(path.join(root, name), 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      continue
    }
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z_0-9]*)\s*=\s*(.*?)\s*$/)
      if (!match) continue
      const [, key, rawValue] = match
      let val = rawValue
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
      val = val.trim()
      if (val && process.env[key] === undefined) process.env[key] = val
    }
  }
}

function parseArgs(argv) {
  const opts = {dryRun: false, force: false, help: false, provider: '', voice: '', ffmpeg: '', model: 'gemini-2.5-flash-preview-tts', bitrate: '64k', delay: -1, filters: []}
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--force') opts.force = true
    else if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg.startsWith('--provider=')) opts.provider = arg.slice(11).toLowerCase()
    else if (arg.startsWith('--voice=')) opts.voice = arg.slice(8)
    else if (arg.startsWith('--ffmpeg=')) opts.ffmpeg = arg.slice(9)
    else if (arg.startsWith('--model=')) opts.model = arg.slice(8)
    else if (arg.startsWith('--bitrate=')) opts.bitrate = arg.slice(10)
    else if (arg.startsWith('--delay=')) {
      opts.delay = Number(arg.slice(8))
      if (!Number.isFinite(opts.delay) || opts.delay < 0) throw new Error('Informe um intervalo válido em milissegundos.')
    }
    else if (!arg.startsWith('-')) opts.filters.push(arg)
    else throw new Error(`Opção desconhecida: ${arg}`)
  }
  return opts
}

function printHelp() {
  console.log(`Gera public/audio/<prática>.mp3 a partir dos roteiros de src/data/practices.ts.

  node scripts/generate-audio.mjs [ids...] [opções]

  --dry-run            Mostra o plano de cada arquivo (falas, deixas, sobreposições) sem chamar a API
  --provider=azure|gemini
                       Padrão: Azure se AZURE_SPEECH_KEY existir, senão Gemini
  --voice=NOME         Azure: ${AZURE_VOICES.join(', ')} (padrão temporário: pt-BR-YaraNeural)
                       Gemini: ${GEMINI_DEFAULT_VOICE} (voz definitiva futura) ou outra voz pré-pronta
  --force              Regenera mesmo se o roteiro não mudou
  --bitrate=64k        Taxa do MP3 (voz mono)
  --delay=MS           Intervalo entre chamadas à API
  --ffmpeg=CAMINHO     Executável do ffmpeg (ou FFMPEG_PATH)`)
}

function findFfmpeg(preferred) {
  const cmd = preferred || process.env.FFMPEG_PATH || process.env.FFMPEG || 'ffmpeg'
  const res = spawnSync(cmd, ['-version'], {stdio: 'ignore'})
  return res.status === 0 ? cmd : ''
}

/* ── PCM: recorte, normalização e WAV (do Fractal) ─────────────────── */

function findRiffDataChunk(buf) {
  if (buf.length < 44 || buf.subarray(0, 4).toString('ascii') !== 'RIFF') return null
  let offset = 12
  while (offset + 8 <= buf.length) {
    const id = buf.subarray(offset, offset + 4).toString('ascii')
    const size = buf.readUInt32LE(offset + 4)
    if (id === 'data') {
      const start = offset + 8
      return buf.subarray(start, Math.min(buf.length, start + size))
    }
    offset += 8 + size + (size % 2)
  }
  return null
}

function bufferToInt16(buf) {
  const pcm = findRiffDataChunk(buf) ?? buf
  const count = Math.floor(pcm.length / 2)
  const samples = new Int16Array(count)
  for (let i = 0; i < count; i++) samples[i] = pcm.readInt16LE(i * 2)
  return samples
}

/** Tira o silêncio das pontas e encurta pausas internas maiores que 0,9 s. */
function trimSilence(samples, sampleRate = SAMPLE_RATE) {
  const win = Math.max(1, Math.round(sampleRate * 0.025))
  const totalFrames = Math.ceil(samples.length / win)
  if (totalFrames === 0) return samples
  const frameRms = new Float64Array(totalFrames)
  let maxRms = 0
  for (let f = 0; f < totalFrames; f++) {
    const start = f * win
    const end = Math.min(samples.length, start + win)
    let sq = 0
    for (let i = start; i < end; i++) sq += samples[i] * samples[i]
    const rms = Math.sqrt(sq / Math.max(1, end - start))
    frameRms[f] = rms
    if (rms > maxRms) maxRms = rms
  }
  const floor = Math.max(Math.pow(10, -45 / 20) * 32768, maxRms * 0.04)
  let first = -1
  let last = -1
  for (let f = 0; f < totalFrames; f++) {
    if (frameRms[f] >= floor) {
      if (first === -1) first = f
      last = f
    }
  }
  if (first === -1) return samples
  const startSample = Math.max(0, first * win - Math.round(sampleRate * 0.012))
  const endSample = Math.min(samples.length, (last + 1) * win + Math.round(sampleRate * 0.065))
  const maxGapFrames = Math.round(0.9 / 0.025)
  const halfGap = Math.round(sampleRate * 0.45)
  const fade = Math.round(sampleRate * 0.01)
  const chunks = []
  let cursor = startSample
  let f = first
  while (f <= last) {
    if (frameRms[f] >= floor) { f++; continue }
    const gapStart = f
    while (f <= last && frameRms[f] < floor) f++
    if (f - gapStart > maxGapFrames) {
      const gapStartSample = Math.max(cursor, gapStart * win)
      const gapEndSample = Math.min(endSample, f * win)
      const keepHeadEnd = Math.min(gapEndSample, gapStartSample + halfGap)
      const keepTailStart = Math.max(keepHeadEnd, gapEndSample - halfGap)
      if (keepTailStart > keepHeadEnd) {
        chunks.push(samples.slice(cursor, keepHeadEnd))
        cursor = keepTailStart
      }
    }
  }
  chunks.push(samples.slice(cursor, endSample))
  chunks.forEach((seg, c) => {
    if (c > 0) for (let i = 0; i < Math.min(fade, seg.length); i++) seg[i] = Math.round(seg[i] * (i / fade))
    if (c < chunks.length - 1) {
      for (let i = 0; i < Math.min(fade, seg.length); i++) {
        const idx = seg.length - 1 - i
        seg[idx] = Math.round(seg[idx] * (i / fade))
      }
    }
  })
  const merged = new Int16Array(chunks.reduce((sum, c) => sum + c.length, 0))
  let offset = 0
  for (const c of chunks) { merged.set(c, offset); offset += c.length }
  return merged
}

function normalizeRms(samples, targetDb = -19) {
  const gate = Math.pow(10, -50 / 20) * 32768
  let sumSq = 0
  let active = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i])
    if (abs > peak) peak = abs
    if (abs >= gate) { sumSq += samples[i] * samples[i]; active++ }
  }
  if (active === 0 || peak === 0) return samples
  const rms = Math.sqrt(sumSq / active)
  const gain = Math.min(Math.pow(10, targetDb / 20) * 32768 / rms, Math.pow(10, -1.5 / 20) * 32768 / peak)
  const out = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) out[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * gain)))
  return out
}

function applyMicroFades(samples, sampleRate = SAMPLE_RATE) {
  const out = new Int16Array(samples)
  const fadeIn = Math.min(out.length, Math.round(sampleRate * 0.006))
  const fadeOut = Math.min(out.length, Math.round(sampleRate * 0.015))
  for (let i = 0; i < fadeIn; i++) out[i] = Math.round(out[i] * (i / Math.max(1, fadeIn)))
  for (let i = 0; i < fadeOut; i++) {
    const idx = out.length - 1 - i
    out[idx] = Math.round(out[idx] * (i / Math.max(1, fadeOut)))
  }
  return out
}

function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const dataBytes = samples.length * 2
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 'ascii')
  buf.writeUInt32LE(36 + dataBytes, 4)
  buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii')
  buf.writeUInt32LE(dataBytes, 40)
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(samples[i], 44 + i * 2)
  return buf
}

/** Fala crua da API → amostras prontas (recortadas, niveladas, com fades). */
function cleanClip(rawBuf, night) {
  return applyMicroFades(normalizeRms(trimSilence(bufferToInt16(rawBuf)), night ? -21 : -19))
}

/* ── Provedores TTS (do Fractal) ───────────────────────────────────── */

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

class QuotaError extends Error {}

async function fetchWithRetry(url, init, attempts = 5, minDelay = 0, timeoutMs = 60000) {
  let wait = 4000
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const res = await fetch(url, {...init, signal: AbortSignal.timeout(timeoutMs)})
    if (res.ok) return res
    const body = await res.text().catch(() => '')
    if (res.status === 429 && /PerDay|daily/i.test(body)) throw new QuotaError(`Cota diária atingida (HTTP 429): ${body.slice(0, 240)}`)
    if ((res.status === 401 || res.status === 403)) throw new Error(`Chave recusada (HTTP ${res.status}). Confira o .env.`)
    const retryable = res.status === 429 || res.status >= 500
    if (!retryable || attempt === attempts) throw new Error(`HTTP ${res.status}: ${body.slice(0, 300)}`)
    const retryAfter = Number(res.headers.get('retry-after'))
    const delay = Math.max(minDelay, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : wait)
    console.warn(`  Tentativa ${attempt}/${attempts}: HTTP ${res.status}; aguardando ${Math.round(delay / 1000)}s...`)
    await sleep(delay)
    wait = Math.min(60000, wait * 2)
  }
  throw new Error('Falha inesperada ao consultar a API de voz.')
}

const escapeXml = s => s
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;')

/**
 * As vozes do Azure abrem o "e" de "perceba" e o "o" de "sobre", e fecham o "o" de "note".
 * O acento vai só no texto enviado ao Azure (a legenda do app não muda).
 */
const azureSpeech = text => text
  .replace(/\b([Pp])erceba\b/g, '$1ercêba')
  .replace(/\b([Ss])obre\b/g, '$1ôbre')
  .replace(/\b([Nn])ote\b/g, '$1óte')

function azureRate(item) {
  if (item.kind === 'cue') return '-10%'
  return item.night ? '-18%' : '-14%'
}

function azurePitch(item, voice) {
  if (voice === 'pt-BR-YaraNeural') return item.night ? '-3%' : '-2%'
  return ''
}

function azureBody(item) {
  let text = azureSpeech(escapeXml(item.text))
  if (item.kind === 'fala') {
    const pauseMs = item.night ? 450 : 350
    text = text.replace(/([.!?])\s+/g, `$1 <break time="${pauseMs}ms"/> `)
  }
  return text
}

async function synthesizeAzure(item, {apiKey, region, voice}) {
  const style = AZURE_STYLES[voice]
  const pitch = azurePitch(item, voice)
  const pitchAttr = pitch ? ` pitch="${pitch}"` : ''
  const body = `<prosody rate="${azureRate(item)}"${pitchAttr}>${azureBody(item)}</prosody>`
  const inner = style ? `<mstts:express-as style="${style}">${body}</mstts:express-as>` : body
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="pt-BR"><voice name="${escapeXml(voice)}">${inner}</voice></speak>`
  const res = await fetchWithRetry(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': apiKey,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm',
      'User-Agent': 'portal-do-paciente-audio',
    },
    body: ssml,
  }, 5, 3200)
  const wav = Buffer.from(await res.arrayBuffer())
  if (!findRiffDataChunk(wav)?.length) throw new Error(`Azure retornou WAV inválido para "${item.text.slice(0, 40)}".`)
  return wav
}

function geminiPrompt(item) {
  const accent = 'em português brasileiro natural do Brasil (sotaque brasileiro neutro, jamais português de Portugal)'
  const tone = item.kind === 'cue'
    ? 'tom macio, suave e calmo, sem pressa, como quem guia a respiração'
    : item.night
      ? 'tom baixo, aveludado, quente e lento, para a hora de dormir'
      : 'tom macio, sereno e próximo, de quem orienta uma pausa de relaxamento num consultório'
  return `Narre ${accent} com ${tone}. Leia apenas o texto, exatamente como está: ${item.text}`
}

async function synthesizeGemini(item, {apiKeys, keyState, model, voice}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  while (keyState.index < apiKeys.length) {
    try {
      const res = await fetchWithRetry(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': apiKeys[keyState.index]},
        body: JSON.stringify({
          contents: [{parts: [{text: geminiPrompt(item)}]}],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {voiceConfig: {prebuiltVoiceConfig: {voiceName: voice}}},
          },
        }),
      }, 4, 15000, Math.max(65000, item.text.length * 450))
      const json = await res.json()
      const part = (json?.candidates?.[0]?.content?.parts ?? []).find(p => p?.inlineData?.data)
      if (part) return Buffer.from(part.inlineData.data, 'base64') // PCM 24 kHz 16 bits mono, sem cabeçalho
      throw new Error(`Gemini retornou sem áudio (${json?.candidates?.[0]?.finishReason || 'vazio'})`)
    } catch (err) {
      if (err instanceof QuotaError && keyState.index + 1 < apiKeys.length) {
        keyState.index++
        console.warn(`  Chave esgotada; usando a chave #${keyState.index + 1}/${apiKeys.length}...`)
        continue
      }
      throw err
    }
  }
  throw new QuotaError('Todas as chaves Gemini atingiram o limite.')
}

/* ── Plano de cada arquivo ─────────────────────────────────────────── */

const hash = value => createHash('sha1').update(value).digest('hex').slice(0, 16)

/** Estimativa para o --dry-run: fala calma ≈ 13 caracteres por segundo. */
const estimateSeconds = (text, night) => text.length / (night ? 11.5 : 13) + 0.3

/** Momentos (em segundos) em que cada fase com deixa começa, lidos da mesma linha do tempo do player. */
function cueMoments(timeline, CUES) {
  const out = []
  let lastKey = ''
  const step = 0.01
  for (let t = 0; t < timeline.total; t += step) {
    const s = timeline.at(t)
    if (s.phaseKey !== lastKey) {
      lastKey = s.phaseKey
      if (s.cue) out.push({at: Math.round(t * 100) / 100, text: CUES[s.cue], kind: 'cue', key: `deixa/${s.cue}`})
    }
  }
  return out
}

function buildJobs(mod, timelineMod, filters) {
  const {practices, segmentsFor, audioFileFor, CUES} = mod
  const jobs = []
  for (const practice of practices) {
    if (filters.length && !filters.includes(practice.id)) continue
    const durations = practice.configuravel
      ? Array.from({length: practice.configuravel.max - practice.configuravel.min + 1}, (_, i) => practice.configuravel.min + i)
      : [undefined]
    for (const minutos of durations) {
      const segments = segmentsFor(practice, minutos)
      const timeline = timelineMod.buildTimeline(segments)
      const night = NIGHT.has(practice.id)
      const falas = segments.flatMap((seg, i) => seg.fala
        ? [{at: timeline.starts[i] + (i === 0 ? FIRST_LEAD_IN : LEAD_IN), text: seg.fala, kind: 'fala', key: `${practice.id}/${seg.id}`, segEnd: timeline.starts[i] + seg.segundos}]
        : [])
      const cues = cueMoments(timeline, CUES)
      const items = [...falas, ...cues].map(it => ({...it, night})).sort((a, b) => a.at - b.at || (a.kind === 'fala' ? -1 : 1))
      const file = audioFileFor(practice, minutos)
      jobs.push({practice, minutos, file, out: path.join(root, 'public', file), total: timeline.total, items, night})
    }
  }
  return jobs
}

/**
 * Encaixa os trechos no tempo. As falas das etapas vêm primeiro (uma fala que encostaria na
 * anterior espera um pouco); as deixas só entram nos espaços livres, senão ficam de fora.
 */
function layout(job, durationOf) {
  const warnings = []
  const falas = []
  let prevEnd = -Infinity
  for (const item of job.items.filter(it => it.kind === 'fala')) {
    const dur = durationOf(item)
    const at = Math.max(item.at, prevEnd + GAP)
    const end = at + dur
    if (end > item.segEnd + 0.05) warnings.push(`fala "${item.key}" termina em ${end.toFixed(1)}s, depois do fim da etapa (${item.segEnd.toFixed(1)}s)`)
    if (end > job.total) warnings.push(`"${item.key}" passa do fim da prática (${end.toFixed(1)}s > ${job.total}s) e será cortada`)
    falas.push({...item, at, dur})
    prevEnd = end
  }
  const placed = [...falas]
  const free = (at, end) => placed.every(p => end + GAP <= p.at || at >= p.at + p.dur + GAP)
  for (const item of job.items.filter(it => it.kind === 'cue')) {
    const dur = durationOf(item)
    if (item.at + dur <= job.total && free(item.at, item.at + dur)) placed.push({...item, dur})
  }
  placed.sort((a, b) => a.at - b.at)
  return {placed, warnings}
}

/* ── Principal ─────────────────────────────────────────────────────── */

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) { printHelp(); return }
  await loadDotEnv()

  const practicesMod = await import(pathToFileURL(path.join(root, 'src', 'data', 'practices.ts')).href)
  const timelineMod = await import(pathToFileURL(path.join(root, 'src', 'audio', 'timeline.ts')).href)
  const jobs = buildJobs(practicesMod, timelineMod, opts.filters)
  if (!jobs.length) throw new Error(`Nenhuma prática encontrada para: ${opts.filters.join(', ')}`)

  const azureKey = process.env.AZURE_SPEECH_KEY
  const geminiKeys = [...new Set([process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY].filter(Boolean).join(',').split(/[,;\s]+/).filter(Boolean))]
  const provider = opts.provider || (azureKey ? 'azure' : geminiKeys.length ? 'gemini' : '')
  const voice = opts.voice || (provider === 'gemini' ? GEMINI_DEFAULT_VOICE : AZURE_VOICES[0])
  const region = process.env.AZURE_SPEECH_REGION || 'brazilsouth'

  // Clipes já gerados ficam em cache (por provedor + voz + prosódia + texto): refazer um arquivo não paga de novo.
  const prosodyTag = provider === 'azure' ? AZURE_PROSODY_VERSION : opts.model
  const clipId = item => hash(JSON.stringify([provider, voice, prosodyTag, item.kind, item.night, item.text]))
  const clipPath = item => path.join(cacheRoot, `${clipId(item)}.wav`)
  const clipDurations = new Map()
  const durationOf = item => {
    const p = clipPath(item)
    if (clipDurations.has(p)) return clipDurations.get(p)
    if (existsSync(p)) return (statSync(p).size - 44) / 2 / SAMPLE_RATE
    return estimateSeconds(item.text, item.night)
  }

  if (opts.dryRun) {
    console.log(`Plano (${provider || 'sem provedor configurado'} · ${voice}) — nada será enviado.\n`)
    const texts = new Set()
    for (const job of jobs) {
      const {placed, warnings} = layout(job, durationOf)
      const skipped = job.items.filter(it => it.kind === 'cue').length - placed.filter(it => it.kind === 'cue').length
      console.log(`${job.file}  (${job.total}s)`)
      for (const it of placed) {
        texts.add(`${it.kind}|${it.night}|${it.text}`)
        console.log(`  ${it.at.toFixed(1).padStart(6)}s  ${it.kind === 'cue' ? '·' : '▸'} ${it.text.length > 72 ? `${it.text.slice(0, 72)}…` : it.text}  (~${it.dur.toFixed(1)}s)`)
      }
      if (skipped) console.log(`  (${skipped} deixa(s) omitida(s) para não atropelar falas)`)
      for (const w of warnings) console.log(`  ! ${w}`)
      console.log('')
    }
    const chars = [...texts].reduce((sum, t) => sum + t.split('|').slice(2).join('|').length, 0)
    console.log(`${texts.size} trechos únicos, ${chars} caracteres no total.`)
    return
  }

  if (!provider) throw new Error('Configure AZURE_SPEECH_KEY ou GEMINI_API_KEY no .env (veja .env.example), ou use --dry-run.')
  if (provider === 'azure' && !azureKey) throw new Error('AZURE_SPEECH_KEY não definida no .env.')
  if (provider === 'gemini' && !geminiKeys.length) throw new Error('GEMINI_API_KEY não definida no .env.')
  if (provider !== 'azure' && provider !== 'gemini') throw new Error(`Provedor desconhecido: ${provider}`)
  const ffmpeg = findFfmpeg(opts.ffmpeg)
  if (!ffmpeg) throw new Error('ffmpeg não encontrado. Instale (Windows: winget install Gyan.FFmpeg) ou informe --ffmpeg=CAMINHO.')

  mkdirSync(cacheRoot, {recursive: true})
  mkdirSync(outRoot, {recursive: true})
  let done = {}
  try { done = JSON.parse(await fs.readFile(jobsFile, 'utf8')) } catch { /* primeira vez */ }

  const keyState = {index: 0}
  const delay = opts.delay >= 0 ? opts.delay : provider === 'gemini' ? 21000 : 3200
  let calls = 0
  const clips = new Map()

  async function clipFor(item) {
    const file = clipPath(item)
    if (clips.has(file)) return clips.get(file)
    let samples
    if (existsSync(file)) {
      samples = bufferToInt16(await fs.readFile(file))
    } else {
      if (calls++ > 0 && delay) await sleep(delay)
      console.log(`  voz: ${item.text.length > 60 ? `${item.text.slice(0, 60)}…` : item.text}`)
      const raw = provider === 'azure'
        ? await synthesizeAzure(item, {apiKey: azureKey, region, voice})
        : await synthesizeGemini(item, {apiKeys: geminiKeys, keyState, model: opts.model, voice})
      samples = cleanClip(raw, item.night)
      await fs.writeFile(file, encodeWav(samples))
    }
    clips.set(file, samples)
    clipDurations.set(file, samples.length / SAMPLE_RATE)
    return samples
  }

  for (const job of jobs) {
    // A assinatura muda quando roteiro, tempos, voz ou provedor mudam.
    const signature = hash(JSON.stringify([provider, voice, prosodyTag, opts.bitrate, job.total, job.items.map(it => [it.at, it.kind, it.text])]))
    if (!opts.force && done[job.file] === signature && existsSync(job.out)) {
      console.log(`= ${job.file} (sem mudanças)`)
      continue
    }
    console.log(`▸ ${job.file}`)
    for (const item of job.items) await clipFor(item)

    const {placed, warnings} = layout(job, durationOf)
    for (const w of warnings) console.warn(`  ! ${w}`)

    const length = Math.round(job.total * SAMPLE_RATE)
    const mix = new Float32Array(length)
    for (const it of placed) {
      const clip = clips.get(clipPath(it))
      const offset = Math.round(it.at * SAMPLE_RATE)
      for (let i = 0; i < clip.length && offset + i < length; i++) mix[offset + i] += clip[i]
    }
    const pcm = new Int16Array(length)
    for (let i = 0; i < length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(mix[i])))

    const tmp = path.join(cacheRoot, `${path.basename(job.file, '.mp3')}.mix.wav`)
    await fs.writeFile(tmp, encodeWav(pcm))
    const res = spawnSync(ffmpeg, [
      '-v', 'error', '-y', '-i', tmp,
      '-af', WARM_FILTER,
      '-ac', '1', '-ar', String(SAMPLE_RATE),
      '-c:a', 'libmp3lame', '-b:a', opts.bitrate,
      '-t', String(job.total),
      '-id3v2_version', '3',
      '-metadata', `title=${job.practice.titulo}${job.minutos ? ` · ${job.minutos} min` : ''}`,
      '-metadata', 'album=Portal do Paciente · Alívio Somático',
      job.out,
    ], {encoding: 'utf8'})
    if (res.status !== 0) throw new Error(`ffmpeg falhou em ${job.file}: ${res.stderr || res.error?.message}`)
    await fs.rm(tmp, {force: true})
    done[job.file] = signature
    await fs.writeFile(jobsFile, JSON.stringify(done, null, 2))
    const size = (await fs.stat(job.out)).size
    console.log(`  ✓ ${job.file} · ${job.total}s · ${(size / 1024).toFixed(0)} KB · ${placed.length} trechos`)
  }
  console.log('\nPronto. O player usa o MP3 quando ele existe; sem ele, segue com o timer e as deixas na tela.')
}

main().catch(err => {
  console.error(`\nErro: ${err.message}`)
  process.exit(1)
})
