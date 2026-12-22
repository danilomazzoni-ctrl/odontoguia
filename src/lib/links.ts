import type {Clinic} from '../data/clinics.ts'

/** wa.me com mensagem pré-preenchida (só a mensagem; nenhum dado do paciente). */
export function whatsappUrl(clinic: Clinic, message: string) {
  return `https://wa.me/${clinic.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}

/** Agenda online da clínica ou, sem ela, o WhatsApp pedindo um horário. */
export function agendaUrl(clinic: Clinic) {
  return clinic.linkAgenda || whatsappUrl(clinic, `Olá, ${clinic.nome}! Gostaria de agendar um retorno.`)
}

export const MESSAGES = {
  home: (c: Clinic) => `Olá, ${c.nome}! Vim pelo Portal do Paciente e gostaria de falar com a clínica.`,
  recepcao: (c: Clinic) => `Olá, ${c.nome}! Tenho a minha primeira consulta marcada e gostaria de falar com a recepção.`,
  posOp: (c: Clinic, procedimento: string, fase: string) =>
    `Olá, ${c.nome}! Estou nos cuidados após ${procedimento} (fase ${fase}), pelo Portal do Paciente, e gostaria de falar com a clínica sobre um sinal de atenção.`,
}

/** Abre um link externo numa nova aba sem expor a janela de origem. */
export function openExternal(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}
