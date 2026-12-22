import type {Clinic} from './clinics.ts'

/**
 * Mensagens do Cartão de Envio Rápido (/:slug/clinica). Cada uma leva um link direto
 * (deep link) para a tela certa do portal, já no procedimento e na fase.
 */

export type QuickMessage = {
  id: string
  rotulo: string
  /** Caminho relativo ao slug da clínica (com query string). */
  caminho: string
  /** Texto da mensagem; {link} e {clinica} são substituídos. */
  texto: string
  /** Em vez do portal, abre um link externo da clínica. */
  externo?: (clinic: Clinic) => string
}

export const quickMessages: QuickMessage[] = [
  {
    id: 'pos-extracao',
    rotulo: 'Pós-Extração / Siso',
    caminho: '/pos-op?proc=extracao&fase=24h',
    texto: 'Olá! Aqui estão os cuidados para as primeiras horas após a sua extração. Marque cada item conforme for fazendo: {link}\n\nQualquer dúvida, é só responder por aqui. — {clinica}',
  },
  {
    id: 'pos-implante',
    rotulo: 'Pós-Implante',
    caminho: '/pos-op?proc=implante&fase=24h',
    texto: 'Olá! Separamos o passo a passo dos cuidados com o seu implante, dia a dia: {link}\n\nEstamos à disposição. — {clinica}',
  },
  {
    id: 'pos-canal',
    rotulo: 'Pós-Canal',
    caminho: '/pos-op?proc=canal&fase=24h',
    texto: 'Olá! Aqui estão as orientações depois do seu tratamento de canal: {link}\n\nSe algo fugir do esperado, fale com a gente. — {clinica}',
  },
  {
    id: 'bruxismo',
    rotulo: 'Bruxismo · Soltar a Mandíbula',
    caminho: '/alivio?play=soltar-mandibula',
    texto: 'Olá! Esta pausa guiada de 3 minutos ajuda a soltar a mandíbula ao longo do dia. Vale repetir sempre que notar o aperto: {link}\n\n— {clinica}',
  },
  {
    id: 'primeira-consulta',
    rotulo: 'Primeira Consulta Tranquila',
    caminho: '/primeira-consulta',
    texto: 'Olá! Que bom que você vem nos conhecer. Aqui tem o que levar, como chegar e uma respiração de 2 minutos para a sala de espera: {link}\n\n— {clinica}',
  },
  {
    id: 'higiene',
    rotulo: 'Timer de Escovação & Placa',
    caminho: '/higiene',
    texto: 'Olá! Este timer guia a escovação em 2 minutos, quadrante por quadrante, e traz os cuidados com placa e alinhadores: {link}\n\n— {clinica}',
  },
  {
    id: 'avaliar',
    rotulo: 'Avaliar no Google',
    caminho: '',
    externo: clinic => clinic.linkGoogleAvaliacao,
    texto: 'Olá! Foi um prazer cuidar de você. Se puder, conte como foi a sua experiência; leva menos de um minuto e ajuda muito a nossa equipe: {link}\n\nObrigado! — {clinica}',
  },
]

export function messageLink(message: QuickMessage, clinic: Clinic, origin: string) {
  return message.externo ? message.externo(clinic) : `${origin}/${clinic.slug}${message.caminho}`
}

export function messageText(message: QuickMessage, clinic: Clinic, origin: string) {
  return message.texto.replace('{link}', messageLink(message, clinic, origin)).replace('{clinica}', clinic.nome)
}
