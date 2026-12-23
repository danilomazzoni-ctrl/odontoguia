import type {Clinic} from '../data/clinics.ts'

/** Saudação pela hora local do aparelho. */
export function greetingFor(now = new Date()): string {
  const h = now.getHours()
  if (h >= 5 && h < 12) return 'Bom dia'
  if (h >= 12 && h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** '09:00' → '9h' · '13:30' → '13h30'. */
const hourLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export type OpenStatus = {open: boolean; label: string}

/**
 * "Aberto agora · até 19h", "Abre hoje às 9h" ou "Fechado · abre amanhã às 9h",
 * a partir do expediente estruturado da clínica. Sem expediente, não mostra nada.
 */
export function openStatus(clinic: Clinic, now = new Date()): OpenStatus | null {
  const hours = clinic.expediente
  if (!hours?.length) return null
  const minutes = now.getHours() * 60 + now.getMinutes()
  const today = now.getDay()
  const todays = hours.find(h => h.dias.includes(today))

  if (todays) {
    if (minutes < toMinutes(todays.abre)) return {open: false, label: `Abre hoje às ${hourLabel(todays.abre)}`}
    if (minutes < toMinutes(todays.fecha)) return {open: true, label: `Aberto agora · até ${hourLabel(todays.fecha)}`}
  }

  for (let offset = 1; offset <= 7; offset++) {
    const day = (today + offset) % 7
    const next = hours.find(h => h.dias.includes(day))
    if (!next) continue
    const when = offset === 1 ? 'amanhã' : WEEKDAYS[day]
    return {open: false, label: `Fechado · abre ${when} às ${hourLabel(next.abre)}`}
  }
  return null
}

/** Dias da semana em que a clínica atende (0 = domingo). Padrão: segunda a sábado. */
export function workingWeekdays(clinic: Clinic): number[] {
  const days = new Set<number>()
  for (const h of clinic.expediente ?? []) for (const d of h.dias) days.add(d)
  return days.size ? [...days].sort((a, b) => a - b) : [1, 2, 3, 4, 5, 6]
}
