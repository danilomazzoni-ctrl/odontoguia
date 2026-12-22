import type {Clinic} from '../data/clinics.ts'

/**
 * Lembrete de calendário (.ics) gerado e baixado no próprio aparelho, sem servidor.
 * No iPhone o Safari abre a tela "Adicionar ao Calendário"; no Android, o app de agenda.
 */

const pad = (n: number) => String(n).padStart(2, '0')
const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')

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

export function buildIcs({titulo, data, clinic}: {titulo: string; data: Date; clinic: Clinic}) {
  const end = new Date(data)
  end.setDate(end.getDate() + 1)
  const whats = clinic.whatsapp.replace(/\D/g, '')
  const description = `${titulo} — lembrete do Portal do Paciente.\n${clinic.nome} · ${clinic.subtitulo}\nWhatsApp: https://wa.me/${whats}`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OdontoGuia//Portal do Paciente//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID?.() ?? Date.now()}@odontoguia.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART;VALUE=DATE:${icsDate(data)}`,
    `DTEND;VALUE=DATE:${icsDate(end)}`,
    `SUMMARY:${escape(titulo)}`,
    `DESCRIPTION:${escape(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(titulo)}`,
    'TRIGGER:PT9H',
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
