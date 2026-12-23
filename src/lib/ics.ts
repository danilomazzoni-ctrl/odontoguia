import type {Clinic} from '../data/clinics.ts'

/**
 * Lembrete de calendário (.ics) gerado e baixado no próprio aparelho, sem servidor.
 * No iPhone o Safari abre a tela "Adicionar ao Calendário"; no Android, o app de agenda.
 */

const pad = (n: number) => String(n).padStart(2, '0')
const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
const icsLocalDateTime = (d: Date) => `${icsDate(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** Valida YYYY-MM-DD e cria Date local sem deslocamento de fuso (UTC-3). */
export function parseLocalDate(ymd: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null
  const [y, m, d] = ymd.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return date
}

function parseTime(hora: string | undefined): [number, number] | null {
  if (!hora || !/^\d{2}:\d{2}$/.test(hora)) return null
  const [h, m] = hora.split(':').map(Number)
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return [h, m]
}

/** Dobra linhas longas (RFC 5545: até 75 octetos). */
function fold(line: string) {
  const out: string[] = []
  let rest = line
  while (rest.length > 72) { out.push(rest.slice(0, 72)); rest = ' ' + rest.slice(72) }
  out.push(rest)
  return out.join('\r\n')
}

export function addMonths(base: Date, months: number) {
  const d = new Date(base)
  d.setMonth(d.getMonth() + months)
  return d
}

export function buildIcs({titulo, data, hora, clinic}: {titulo: string; data: Date; hora?: string; clinic: Clinic}) {
  const parsedTime = parseTime(hora)
  const whats = clinic.whatsapp.replace(/\D/g, '')
  const description = `${titulo} — lembrete do Portal do Paciente.\n${clinic.nome} · ${clinic.subtitulo}\nWhatsApp: https://wa.me/${whats}`

  let dateLines: string[]
  let trigger: string
  if (parsedTime) {
    const start = new Date(data.getFullYear(), data.getMonth(), data.getDate(), parsedTime[0], parsedTime[1], 0)
    const end = new Date(start.getTime() + 60 * 60 * 1000)
    dateLines = [`DTSTART:${icsLocalDateTime(start)}`, `DTEND:${icsLocalDateTime(end)}`]
    trigger = '-P1D'
  } else {
    const end = new Date(data.getFullYear(), data.getMonth(), data.getDate() + 1)
    dateLines = [`DTSTART;VALUE=DATE:${icsDate(data)}`, `DTEND;VALUE=DATE:${icsDate(end)}`]
    trigger = 'PT9H'
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OdontoGuia//Portal do Paciente//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID?.() ?? Date.now()}@odontoguia.app`,
    `DTSTAMP:${stamp(new Date())}`,
    ...dateLines,
    `SUMMARY:${escape(titulo)}`,
    `LOCATION:${escape(clinic.endereco)}`,
    `DESCRIPTION:${escape(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(titulo)}`,
    `TRIGGER:${trigger}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadIcs(filename: string, content: string) {
  const blob = new Blob([content], {type: 'text/calendar;charset=utf-8'})
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
