import type {ProcedureId} from './postOp.ts'
import {clinicHasAbout, clinicHasModule, clinicHygieneIds, clinicPractices, clinicProcedures, type Clinic, type ClinicModuleKey} from './clinics.ts'

/**
 * Mensagens do Envio Rápido (/:slug/clinica). Cada uma leva um link direto (deep link)
 * para a tela certa do portal, já no procedimento e na fase. Agrupadas pelo momento
 * do atendimento, para o dentista achar em um toque.
 */

export type QuickGroup = 'procedimento' | 'bem-estar' | 'rotina' | 'clinica'

export const QUICK_GROUPS: {id: QuickGroup; rotulo: string}[] = [
  {id: 'procedimento', rotulo: 'Após procedimento'},
  {id: 'bem-estar', rotulo: 'Bem-estar'},
  {id: 'rotina', rotulo: 'Rotina'},
  {id: 'clinica', rotulo: 'Clínica'},
]

export type QuickIcon = 'clipboard' | 'waves' | 'moon' | 'wind' | 'brush' | 'floss' | 'shield' | 'aligner' | 'home' | 'calendar' | 'users' | 'star'

export type QuickMessage = {
  id: string
  rotulo: string
  /** Uma linha que diz o que o paciente recebe. */
  resumo: string
  grupo: QuickGroup
  icone: QuickIcon
  /** Caminho relativo ao slug da clínica (com query string). */
  caminho: string
  /** Texto da mensagem; {link} e {clinica} são substituídos. */
  texto: string
  /** Em vez do portal, abre um link externo da clínica. */
  externo?: (clinic: Clinic) => string
  /** Só aparece se a clínica tiver este módulo, procedimento, prática ou guia. */
  requer?: {modulo?: ClinicModuleKey; proc?: ProcedureId; pratica?: string; guia?: string; sobre?: boolean; avaliacao?: boolean}
}

export const quickMessages: QuickMessage[] = [
  {
    id: 'pos-extracao',
    rotulo: 'Pós-extração',
    resumo: 'Siso e extrações: primeiras horas, com checklist',
    grupo: 'procedimento',
    icone: 'clipboard',
    caminho: '/pos-op?proc=extracao&fase=24h',
    requer: {modulo: 'posOp', proc: 'extracao'},
    texto: 'Olá! Aqui estão os cuidados para as primeiras horas após a sua extração. Marque cada item conforme for fazendo: {link}\n\nQualquer dúvida, é só responder por aqui. — {clinica}',
  },
  {
    id: 'pos-implante',
    rotulo: 'Pós-implante',
    resumo: 'Cuidados dia a dia, da cirurgia à cicatrização',
    grupo: 'procedimento',
    icone: 'clipboard',
    caminho: '/pos-op?proc=implante&fase=24h',
    requer: {modulo: 'posOp', proc: 'implante'},
    texto: 'Olá! Separamos o passo a passo dos cuidados com o seu implante, dia a dia: {link}\n\nEstamos à disposição. — {clinica}',
  },
  {
    id: 'pos-canal',
    rotulo: 'Pós-canal',
    resumo: 'O que esperar e o que evitar depois do canal',
    grupo: 'procedimento',
    icone: 'clipboard',
    caminho: '/pos-op?proc=canal&fase=24h',
    requer: {modulo: 'posOp', proc: 'canal'},
    texto: 'Olá! Aqui estão as orientações depois do seu tratamento de canal: {link}\n\nSe algo fugir do esperado, fale com a gente. — {clinica}',
  },
  {
    id: 'pos-gengiva',
    rotulo: 'Gengiva e limpeza',
    resumo: 'Cuidados depois da raspagem ou cirurgia de gengiva',
    grupo: 'procedimento',
    icone: 'clipboard',
    caminho: '/pos-op?proc=gengiva&fase=24h',
    requer: {modulo: 'posOp', proc: 'gengiva'},
    texto: 'Olá! Aqui estão os cuidados com a sua gengiva nos próximos dias: {link}\n\nQualquer dúvida, é só responder por aqui. — {clinica}',
  },
  {
    id: 'bruxismo',
    rotulo: 'Soltar a mandíbula',
    resumo: 'Pausa guiada de 3 min para quem aperta os dentes',
    grupo: 'bem-estar',
    icone: 'waves',
    caminho: '/alivio?play=soltar-mandibula',
    requer: {modulo: 'alivio', pratica: 'soltar-mandibula'},
    texto: 'Olá! Esta pausa guiada de 3 minutos ajuda a soltar a mandíbula ao longo do dia. Vale repetir sempre que notar o aperto: {link}\n\n— {clinica}',
  },
  {
    id: 'antes-de-dormir',
    rotulo: 'Antes de dormir',
    resumo: 'Relaxamento de 10 min para o bruxismo noturno',
    grupo: 'bem-estar',
    icone: 'moon',
    caminho: '/alivio?play=antes-de-dormir',
    requer: {modulo: 'alivio', pratica: 'antes-de-dormir'},
    texto: 'Olá! Este relaxamento guiado de 10 minutos é para fazer na cama, antes de dormir. Ajuda a mandíbula a descansar durante a noite: {link}\n\n— {clinica}',
  },
  {
    id: 'ansiedade',
    rotulo: 'Respiração pré-consulta',
    resumo: '2 minutos de calma para a sala de espera',
    grupo: 'bem-estar',
    icone: 'wind',
    caminho: '/alivio?play=ansiedade-pre-consulta',
    requer: {modulo: 'alivio', pratica: 'ansiedade-pre-consulta'},
    texto: 'Olá! Se bater aquele frio na barriga antes da consulta, esta respiração guiada de 2 minutos ajuda a chegar mais tranquilo: {link}\n\nAté breve! — {clinica}',
  },
  {
    id: 'higiene',
    rotulo: 'Escovação guiada',
    resumo: 'Timer de 2 min, quadrante por quadrante',
    grupo: 'rotina',
    icone: 'brush',
    caminho: '/higiene',
    requer: {modulo: 'higiene', guia: 'timer'},
    texto: 'Olá! Este timer guia a escovação em 2 minutos, quadrante por quadrante, e traz os cuidados com placa e alinhadores: {link}\n\n— {clinica}',
  },
  {
    id: 'fio-dental',
    rotulo: 'Fio dental passo a passo',
    resumo: 'O movimento em "C", sem machucar a gengiva',
    grupo: 'rotina',
    icone: 'floss',
    caminho: '/higiene?aba=guias&guia=fio-dental',
    requer: {modulo: 'higiene', guia: 'fio-dental'},
    texto: 'Olá! Aqui está o passo a passo do fio dental, do jeito que conversamos: {link}\n\n— {clinica}',
  },
  {
    id: 'placa',
    rotulo: 'Cuidados com a placa',
    resumo: 'Como limpar e guardar a placa de bruxismo',
    grupo: 'rotina',
    icone: 'shield',
    caminho: '/higiene?aba=guias&guia=placa',
    requer: {modulo: 'higiene', guia: 'placa'},
    texto: 'Olá! Aqui estão os cuidados com a sua placa: como limpar, guardar e quando trazer na revisão: {link}\n\n— {clinica}',
  },
  {
    id: 'alinhadores',
    rotulo: 'Cuidados com alinhadores',
    resumo: 'Tempo de uso, limpeza e troca na data certa',
    grupo: 'rotina',
    icone: 'aligner',
    caminho: '/higiene?aba=guias&guia=alinhadores',
    requer: {modulo: 'higiene', guia: 'alinhadores'},
    texto: 'Olá! Aqui estão os cuidados com os seus alinhadores: quanto tempo usar, como limpar e quando trocar: {link}\n\n— {clinica}',
  },
  {
    id: 'portal-recepcao',
    rotulo: 'Portal do paciente',
    resumo: 'Todas as orientações da clínica num só link',
    grupo: 'clinica',
    icone: 'home',
    caminho: '',
    texto: 'Olá! Este é o nosso Portal do Paciente, com orientações e pausas de bem-estar. Vale salvar na tela inicial: {link}\n\n— {clinica}',
  },
  {
    id: 'primeira-consulta',
    rotulo: 'Primeira consulta',
    resumo: 'O que levar, como chegar e uma respiração',
    grupo: 'clinica',
    icone: 'calendar',
    caminho: '/primeira-consulta',
    requer: {modulo: 'primeiraConsulta'},
    texto: 'Olá! Que bom que você vem nos conhecer. Aqui tem o que levar, como chegar e uma respiração de 2 minutos para a sala de espera: {link}\n\n— {clinica}',
  },
  {
    id: 'equipe-servicos',
    rotulo: 'Conheça a clínica',
    resumo: 'Equipe, tratamentos, horários e endereço',
    grupo: 'clinica',
    icone: 'users',
    caminho: '/sobre',
    requer: {sobre: true},
    texto: 'Olá! Conheça a nossa equipe, os tratamentos, os horários e o endereço: {link}\n\n— {clinica}',
  },
  {
    id: 'avaliar',
    rotulo: 'Avaliar no Google',
    resumo: 'Um pedido gentil, que leva menos de um minuto',
    grupo: 'clinica',
    icone: 'star',
    caminho: '',
    externo: clinic => clinic.linkGoogleAvaliacao,
    requer: {avaliacao: true},
    texto: 'Olá! Foi um prazer cuidar de você. Se puder, conte como foi a sua experiência; leva menos de um minuto e ajuda muito a nossa equipe: {link}\n\nObrigado! — {clinica}',
  },
]

/** Mensagens que fazem sentido para esta clínica (módulos, procedimentos e práticas ativos). */
export function clinicQuickMessages(clinic: Clinic): QuickMessage[] {
  const procs = clinicProcedures(clinic)
  const practiceIds = clinicPractices(clinic).map(p => p.id)
  const guides = clinicHygieneIds(clinic)
  return quickMessages.filter(m => {
    const r = m.requer
    if (!r) return true
    if (r.modulo && !clinicHasModule(clinic, r.modulo)) return false
    if (r.proc && !procs.includes(r.proc)) return false
    if (r.pratica && !practiceIds.includes(r.pratica)) return false
    if (r.guia && !guides.includes(r.guia)) return false
    if (r.sobre && !clinicHasAbout(clinic)) return false
    if (r.avaliacao && !clinic.linkGoogleAvaliacao) return false
    return true
  })
}

export function messageLink(message: QuickMessage, clinic: Clinic, origin: string) {
  return message.externo ? message.externo(clinic) : `${origin}/${clinic.slug}${message.caminho}`
}

export function messageText(message: QuickMessage, clinic: Clinic, origin: string) {
  return message.texto.replace('{link}', messageLink(message, clinic, origin)).replace('{clinica}', clinic.nome)
}
