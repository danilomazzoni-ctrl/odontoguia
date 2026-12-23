import {audioContext, masterNode} from './engine.ts'

/**
 * Som ambiente de uma prática (o marulho da represa, tirado do próprio vídeo).
 *
 * Toca pelo Web Audio a partir de um buffer decodificado, com `loop` no próprio nó: assim a
 * volta não tem o vãozinho que o <audio loop> deixa em MP3. As pontas mudas que o codificador
 * MP3 acrescenta são puladas (loopStart/loopEnd no primeiro e no último som de verdade).
 * Entra e sai sempre com rampas suaves.
 */

const files = new Map<string, Promise<ArrayBuffer | null>>()
const decoded = new Map<string, {buffer: AudioBuffer; start: number; end: number}>()

let src: AudioBufferSourceNode | null = null
let gain: GainNode | null = null
let playingUrl = ''
let seq = 0

/** Baixa o arquivo cedo (sem criar o contexto de áudio, que só nasce no toque). */
export function preloadAmbient(url: string) {
  if (!url || files.has(url)) return
  files.set(url, fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null))
}

async function load(url: string, ctx: AudioContext) {
  const ready = decoded.get(url)
  if (ready) return ready
  preloadAmbient(url)
  const data = await files.get(url)
  if (!data) { files.delete(url); return null }
  try {
    // decodeAudioData "consome" o ArrayBuffer: decodifica uma cópia para poder repetir.
    const buffer = await ctx.decodeAudioData(data.slice(0))
    const ch = buffer.getChannelData(0)
    const edge = Math.min(ch.length >> 2, Math.floor(buffer.sampleRate * 0.25))
    let a = 0
    while (a < edge && Math.abs(ch[a]) < 1e-4) a++
    let b = ch.length - 1
    while (b > ch.length - edge && Math.abs(ch[b]) < 1e-4) b--
    const item = {buffer, start: a / buffer.sampleRate, end: (b + 1) / buffer.sampleRate}
    decoded.set(url, item)
    return item
  } catch {
    return null
  }
}

/** Liga (ou mantém) o ambiente no nível pedido, com entrada suave. Chamar após destravar o áudio. */
export async function startAmbient(url: string, level: number, fadeSeconds = 2.5) {
  const ctx = audioContext()
  const out = masterNode()
  if (!ctx || !out || !url) return
  const my = ++seq
  if (src && playingUrl === url && gain) {
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(level, ctx.currentTime, fadeSeconds / 3)
    return
  }
  teardown()
  const item = await load(url, ctx)
  if (!item || my !== seq) return
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, ctx.currentTime)
  g.gain.setTargetAtTime(level, ctx.currentTime, fadeSeconds / 3)
  const s = ctx.createBufferSource()
  s.buffer = item.buffer
  s.loop = true
  s.loopStart = item.start
  s.loopEnd = item.end
  s.connect(g).connect(out)
  s.start(ctx.currentTime + 0.02, item.start + Math.random() * Math.max(0, item.end - item.start - 1))
  src = s
  gain = g
  playingUrl = url
}

/** Apaga o ambiente devagar e para o nó no fim da rampa. */
export function pauseAmbient(fadeSeconds = 0.8) {
  const ctx = audioContext()
  seq++
  if (!ctx || !src || !gain) return
  const s = src, g = gain
  src = null
  gain = null
  playingUrl = ''
  g.gain.cancelScheduledValues(ctx.currentTime)
  g.gain.setTargetAtTime(0.0001, ctx.currentTime, Math.max(0.05, fadeSeconds / 4))
  try { s.stop(ctx.currentTime + fadeSeconds + 0.1) } catch { /* já parado */ }
  s.onended = () => { s.disconnect(); g.disconnect() }
}

function teardown() {
  if (src) { try { src.stop() } catch { /* já parado */ } src.disconnect() }
  gain?.disconnect()
  src = null
  gain = null
  playingUrl = ''
}

export function stopAmbient(immediate = false) {
  if (immediate) { seq++; teardown(); return }
  pauseAmbient(0.3)
}
