/**
 * Configuração white-label multi-tenant: uma entrada por clínica, mapeada pelo slug da URL
 * (odontoguia.app/<slug>). Para cadastrar uma clínica nova, copie um bloco, troque os dados
 * e o tema. Nada aqui identifica pacientes: são só dados públicos da clínica.
 */
import type {ProcedureId} from './postOp.ts'
import {practices, type Practice} from './practices.ts'

export type ClinicTheme = {
  bg: string
  surface: string
  border: string
  primary: string
  onPrimary: string
  accent: string
  /** Versão mais escura do acento, para texto sobre fundo claro (contraste AA). */
  accentStrong: string
  accentSoft: string
  text: string
  muted: string
  alertBg: string
  alertBorder: string
  alertText: string
  /** Fundo do player escuro. */
  playerBg: string
}

export type ClinicMember = {
  id: string
  nome: string
  nomeCurto: string
  cro: string
  foto: string
  destaques: string[]
  bio: string
  /** Tem login próprio no painel /:slug/clinica (a senha fica só no servidor, em CLINIC_PASSWORDS). */
  login?: boolean
}

export type ClinicTreatment = {
  id: string
  titulo: string
  resumo: string
  descricao: string
}

export type ClinicPhoto = {
  src: string
  legenda: string
}

export type ClinicModuleKey = 'posOp' | 'alivio' | 'higiene' | 'primeiraConsulta'

/** Expediente estruturado (para o aviso "Aberto agora"). dias: 0 = domingo … 6 = sábado. */
export type ClinicHours = {dias: number[]; abre: string; fecha: string}

export type ClinicAreas = {
  posOp?: boolean
  alivio?: boolean
  higiene?: boolean
  primeiraConsulta?: boolean
  procedimentos?: ProcedureId[]
  praticas?: string[]
  guiasHigiene?: string[]
}

export type Clinic = {
  slug: string
  /** Outros endereços que levam à mesma clínica (ex.: /dr-alencar). */
  aliases?: string[]
  nome: string
  subtitulo: string
  /** Duas ou três letras para o monograma geométrico (quando marca = 'monograma'). */
  iniciaisMonograma: string
  /** Logo opcional (SVG/PNG em /public ou URL). Quando existe, substitui o dente. */
  logoUrl?: string
  /** Marca sem logo próprio: o dente do portal (padrão), monograma ou o ícone da Odonto Coriolano. */
  marca?: 'dente' | 'monograma' | 'coriolano'
  /** Tipografia do nome da clínica no cabeçalho. */
  brandFont?: 'serif' | 'rounded'
  /**
   * Estilo visual completo. 'ardosia': tipografia contemporânea, cartões em grade com sombras
   * macias, logo perolado com aro dourado e abertura animada na primeira visita.
   */
  estilo?: 'ardosia'
  /** Indica a matriz/vitrine completa do OdontoGuia (exibida na raiz /). */
  isMatriz?: boolean
  /** Clínica de demonstração (permite exibir dica de senha no painel interno). */
  isDemo?: boolean
  /** Há senha compartilhada da recepção ("equipe") no servidor, em CLINIC_PASSWORDS. */
  loginEquipe?: boolean
  /** Só para clínicas de demonstração: senha pública, conferida no próprio app e exibida na tela. */
  senhaDemo?: string
  /** Linha curta de responsável/CRO quando não há lista de equipe. */
  croResumo?: string
  /** Somente dígitos, com DDI e DDD (ex.: 5511999990000). */
  whatsapp: string
  /** Link da agenda online. Vazio: o botão abre o WhatsApp pedindo um horário. */
  linkAgenda: string
  linkGoogleAvaliacao: string
  endereco: string
  horarios?: string[]
  /** Mesmo expediente de `horarios`, em formato que o app entende. */
  expediente?: ClinicHours[]
  orientacoesChegada: string
  /** Título da tela inicial (padrão: "Cuidado Diário"). */
  headline?: string
  equipe?: ClinicMember[]
  tratamentos?: ClinicTreatment[]
  fotos?: ClinicPhoto[]
  areas?: ClinicAreas
  theme?: Partial<ClinicTheme>
}

/** Grafite & Bronze: o tema padrão do Portal do Paciente. */
export const DEFAULT_THEME: ClinicTheme = {
  bg: '#F6F6F4',
  surface: '#FFFFFF',
  border: '#E5E3DF',
  primary: '#1C1E21',
  onPrimary: '#FFFFFF',
  accent: '#A88F7A',
  accentStrong: '#7A624E',
  accentSoft: '#EFEAE4',
  text: '#23262A',
  muted: '#666A70',
  alertBg: '#F9F3EC',
  alertBorder: '#D9C4AE',
  alertText: '#5E432C',
  playerBg: '#141B2E',
}

const ALL_PROCEDURES: ProcedureId[] = ['extracao', 'implante', 'canal', 'gengiva']
const DEFAULT_HYGIENE_IDS = ['timer', 'escovacao', 'fio-dental', 'placa', 'alinhadores', 'protese']

export const clinics: Record<string, Clinic> = {
  'instituto-alencar': {
    slug: 'instituto-alencar',
    aliases: ['dr-alencar', 'alencar', 'matriz'],
    nome: 'Instituto Alencar',
    subtitulo: 'Reabilitação',
    iniciaisMonograma: 'IA',
    croResumo: 'Dr. Ricardo Alencar · CRO 48210',
    isMatriz: true,
    isDemo: true,
    senhaDemo: '1234',
    whatsapp: '5511900000001',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Instituto+Alencar+Reabilita%C3%A7%C3%A3o',
    endereco: 'Av. Paulista, 1200 · conj. 84 · São Paulo',
    orientacoesChegada: 'Estacionamento no local. Chegue 10 minutos antes para o cadastro na recepção.',
    headline: 'Cuidado Diário',
  },
  'odonto-coriolano': {
    slug: 'odonto-coriolano',
    aliases: ['coriolano'],
    nome: 'Odonto Coriolano',
    subtitulo: 'Vila Romana · São Paulo',
    iniciaisMonograma: 'OC',
    marca: 'coriolano',
    brandFont: 'rounded',
    estilo: 'ardosia',
    loginEquipe: true,
    whatsapp: '5511916919400',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Odonto+Coriolano+Vila+Romana+S%C3%A3o+Paulo',
    endereco: 'R. Coriolano, 287 - Vila Romana, São Paulo',
    horarios: ['Seg à Sex · 9:00 - 19:00*', 'Sáb · 10:00 - 14:00'],
    expediente: [
      {dias: [1, 2, 3, 4, 5], abre: '09:00', fecha: '19:00'},
      {dias: [6], abre: '10:00', fecha: '14:00'},
    ],
    orientacoesChegada: 'R. Coriolano, 287 – Vila Romana. Chegue 10 minutos antes da consulta.',
    headline: 'Cuidado Diário',
    equipe: [
      {
        id: 'maria-amalia',
        nome: 'Dra. Maria Amália de Toledo Mazzoni',
        nomeCurto: 'Dra. Maria Amália',
        cro: '53929',
        login: true,
        foto: '/clinics/odonto-coriolano/dra-maria-amalia.jpg',
        destaques: ['Ortodontia', 'Ortopedia Funcional', 'Periodontia', 'Microcirurgia', 'Laserterapia'],
        bio: 'Formada pela Universidade de Marília em 1994, com Pós-Graduação em Ortodontia e Ortopedia Funcional dos Maxilares. Aperfeiçoamento em Periodontia e aprimoramento em Microcirurgia e Cirurgia Plástica Experimental pela UNESP de Botucatu. Especialista em Ortodontia com habilitação em Laserterapia. Utiliza protocolo do IPEN/USP.',
      },
      {
        id: 'ana-paula',
        nome: 'Dra. Ana Paula Vilela Giometti',
        nomeCurto: 'Dra. Ana Paula',
        cro: '63119',
        login: true,
        foto: '/clinics/odonto-coriolano/dra-ana-paula.jpg',
        destaques: ['Odontopediatria USP', 'Implantes', 'Odontologia Hospitalar', 'Laserterapia', 'Óxido Nitroso'],
        bio: 'Formada pela Universidade de Marília em 1993, com Pós-Graduação em Odontopediatria pela USP e Curso de Dentística Estética Adesiva pela USP. Realiza capacitação profissional com ciclos periódicos de 3 anos pela ABO do Paraná para clínicas de bebês, câncer bucal, atendimento a gestantes e outros pacientes de risco. Especialista em Implantes e Odontologia Hospitalar pela Faculdade Santa Marcelina, Pós-Graduação em Pacientes Oncológicos pelo Einstein, habilitação em Laserterapia e em sedação medicamentosa com óxido nitroso na odontologia pela Associação Paulista de Implantodontia e Ortodontia. Utiliza protocolo do IPEN/USP.',
      },
      {
        id: 'juliana',
        nome: 'Dra. Juliana Loiola Bydlowssk',
        nomeCurto: 'Dra. Juliana',
        cro: '77754',
        login: true,
        foto: '/clinics/odonto-coriolano/dra-juliana.jpg',
        destaques: ['Endodontia', 'Pacientes Especiais USP', 'TEA', 'Saúde Pública'],
        bio: 'Formada pela Pontifícia Universidade Católica de Campinas em 2000. Especialista em Endodontia pelo Hospital Geral do Exército – São Paulo (2007). Especialista em Pacientes com Necessidades Especiais pela Fundecto USP São Paulo (2022) e imersão em tratamento do Espectro Autista (TEA) na odontologia (2022). Especialista em Saúde Pública com ênfase em Saúde da Família pela Universidade Anhembi Morumbi (2023). Cirurgiã-dentista do CEO-AMA Anhanguera desde março de 2023 e curso de Cardiologia Básica e Pneumologia Básica para Cirurgiões-Dentistas no InCor/HC-USP (2023).',
      },
    ],
    tratamentos: [
      {
        id: 'aparelho-alinhadores',
        titulo: 'Aparelho Dental e Alinhadores',
        resumo: 'Alinhadores invisíveis, cerâmica e autoligados',
        descricao: 'Oferecemos alinhadores invisíveis removíveis, aparelhos estéticos de cerâmica discretos e aparelhos autoligados que garantem mais conforto e rapidez no tratamento.',
      },
      {
        id: 'clareamento',
        titulo: 'Clareamento Dental',
        resumo: 'Laser, caseiro ou misto',
        descricao: 'O clareamento dental é o tratamento ideal para quem deseja melhorar sua estética. Em nossa clínica oferecemos o tratamento a laser, o caseiro e o misto.',
      },
      {
        id: 'endodontia',
        titulo: 'Endodontia',
        resumo: 'Tratamento de canal e tecidos periapicais',
        descricao: 'Especialidade da odontologia responsável pelo estudo da polpa dentária, de todo o sistema de canais radiculares e dos tecidos periapicais, bem como das doenças que os afligem.',
      },
      {
        id: 'facetas',
        titulo: 'Facetas Laminadas',
        resumo: 'Estética e função mastigatória',
        descricao: 'A utilização das facetas é uma alternativa de tratamento tanto no restabelecimento da estética dental quanto como recurso reabilitador da função mastigatória.',
      },
      {
        id: 'implante',
        titulo: 'Implante Dental',
        resumo: 'Reabilitação mastigatória e estética',
        descricao: 'Além de devolver a função mastigatória e a estética, o implante dentário representa uma mudança de vida para o paciente, que pode ter de volta o prazer de mastigar e a satisfação de sorrir.',
      },
      {
        id: 'ortopedia-funcional',
        titulo: 'Ortopedia Funcional dos Maxilares',
        resumo: 'Crescimento e desenvolvimento dos arcos',
        descricao: 'A OFM é a especialidade que diagnostica, previne, controla e trata os problemas de crescimento e desenvolvimento que afetam os arcos dentários e suas bases.',
      },
      {
        id: 'odontopediatria',
        titulo: 'Odontopediatria',
        resumo: 'Saúde bucal desde a gestação',
        descricao: 'A odontopediatria é o ramo da odontologia que cuida da saúde bucal das crianças. As mães devem procurar esses profissionais ainda durante a gravidez.',
      },
      {
        id: 'protese',
        titulo: 'Prótese Dental',
        resumo: 'Reposição e estabilidade do sorriso',
        descricao: 'A reposição dos dentes faltantes é fundamental para a estabilidade de todos os dentes. É importante uma avaliação e um adequado planejamento para estabelecer uma solução para cada caso.',
      },
    ],
    fotos: [
      {src: '/clinics/odonto-coriolano/fachada.jpg', legenda: 'Fachada na R. Coriolano, 287'},
      {src: '/clinics/odonto-coriolano/entrada.jpg', legenda: 'Entrada da clínica'},
      {src: '/clinics/odonto-coriolano/recepcao.jpg', legenda: 'Recepção ampla e iluminada'},
      {src: '/clinics/odonto-coriolano/interior.jpg', legenda: 'Atendimento na recepção'},
      {src: '/clinics/odonto-coriolano/espera.jpg', legenda: 'Espaço de espera'},
      {src: '/clinics/odonto-coriolano/consultorio.jpg', legenda: 'Consultório moderno'},
      {src: '/clinics/odonto-coriolano/atendimento.jpg', legenda: 'Cuidado humanizado'},
    ],
    // Ardósia: o azul do logo da clínica, lavanda nos destaques e ouro só no logo e nos detalhes.
    theme: {
      bg: '#F4F6FB',
      surface: '#FFFFFF',
      border: '#E3E7F1',
      primary: '#3E4C78',
      onPrimary: '#FFFFFF',
      accent: '#7262CF',
      accentStrong: '#5E4CB8',
      accentSoft: '#EFECFD',
      text: '#1B2236',
      muted: '#5F667C',
      alertBg: '#FBF5EA',
      alertBorder: '#E5CFA2',
      alertText: '#664A1A',
      playerBg: '#141B30',
    },
  },
  'dra-clara-mendes': {
    slug: 'dra-clara-mendes',
    aliases: ['dra-clara'],
    nome: 'Dra. Clara Mendes',
    subtitulo: 'DTM & Estética',
    iniciaisMonograma: 'CM',
    croResumo: 'Dra. Clara Mendes · CRO 91204',
    isDemo: true,
    senhaDemo: '1234',
    whatsapp: '5511900000002',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Dra+Clara+Mendes+DTM',
    endereco: 'Rua Oscar Freire, 380 · sala 12 · São Paulo',
    orientacoesChegada: 'Há manobrista na porta. Se vier de metrô, a estação Oscar Freire fica a 4 minutos a pé.',
    headline: 'Seu Cuidado',
    areas: {
      posOp: true,
      alivio: true,
      higiene: true,
      primeiraConsulta: true,
      procedimentos: ['extracao', 'gengiva'],
      guiasHigiene: ['timer', 'escovacao', 'fio-dental', 'placa', 'alinhadores'],
    },
    // Verde Floresta + Ouro.
    theme: {
      bg: '#F7F5EF',
      border: '#E4E0D4',
      primary: '#153026',
      accent: '#BFA26E',
      accentStrong: '#7E6634',
      accentSoft: '#F0EADB',
      text: '#1D2A24',
      muted: '#5F6862',
      alertBg: '#F8F3E7',
      alertBorder: '#D8C79F',
      alertText: '#5A4A22',
      playerBg: '#132A21',
    },
  },
  'clinica-nobre': {
    slug: 'clinica-nobre',
    nome: 'Clínica Nobre',
    subtitulo: 'Implantes',
    iniciaisMonograma: 'CN',
    croResumo: 'Dr. Henrique Nobre · CRO 67412',
    isDemo: true,
    senhaDemo: '1234',
    whatsapp: '5511900000003',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Cl%C3%ADnica+Nobre+Implantes',
    endereco: 'Al. Santos, 2100 · 6º andar · São Paulo',
    orientacoesChegada: 'Entrada pela recepção do edifício; informe o nome da clínica na portaria.',
    headline: 'Seu Cuidado',
    areas: {
      posOp: true,
      alivio: true,
      higiene: true,
      primeiraConsulta: true,
      procedimentos: ['implante', 'extracao', 'gengiva'],
      guiasHigiene: ['timer', 'escovacao', 'fio-dental', 'protese'],
    },
    // Azul-marinho + Bronze claro.
    theme: {
      primary: '#1B2A41',
      accent: '#A88F7A',
      text: '#1E2633',
      playerBg: '#18212F',
    },
  },
}

/** Clínica exibida na raiz (/). */
export const DEFAULT_CLINIC_SLUG = 'instituto-alencar'

export function findClinic(slug: string | undefined): Clinic | undefined {
  if (!slug) return clinics[DEFAULT_CLINIC_SLUG]
  const key = slug.toLowerCase()
  return clinics[key] ?? Object.values(clinics).find(c => c.aliases?.includes(key))
}

export function themeOf(clinic: Clinic): ClinicTheme {
  return {...DEFAULT_THEME, ...clinic.theme}
}

/** "Instituto Alencar · Reabilitação" */
export const clinicLine = (clinic: Clinic) => `${clinic.nome} · ${clinic.subtitulo}`

/* ── Helpers de áreas contratadas e identidade ──────────────────────── */

export function clinicHasModule(clinic: Clinic, mod: ClinicModuleKey): boolean {
  const val = clinic.areas?.[mod]
  return val === undefined ? true : val
}

export function clinicProcedures(clinic: Clinic): ProcedureId[] {
  const list = clinic.areas?.procedimentos
  if (!list || list.length === 0) return ALL_PROCEDURES
  return ALL_PROCEDURES.filter(id => list.includes(id))
}

export function clinicPractices(clinic: Clinic): Practice[] {
  const list = clinic.areas?.praticas
  if (!list || list.length === 0) return practices
  const filtered = practices.filter(p => list.includes(p.id))
  return filtered.length > 0 ? filtered : practices
}

export function clinicHygieneIds(clinic: Clinic): string[] {
  const list = clinic.areas?.guiasHigiene
  if (!list || list.length === 0) return DEFAULT_HYGIENE_IDS
  return list
}

export function clinicHasAbout(clinic: Clinic): boolean {
  return Boolean(clinic.equipe?.length || clinic.tratamentos?.length || clinic.fotos?.length)
}

export function findClinicMember(clinic: Clinic, memberId?: string): ClinicMember | undefined {
  if (!memberId || !clinic.equipe?.length) return undefined
  return clinic.equipe.find(m => m.id === memberId)
}

export function clinicCroLine(clinic: Clinic, memberId?: string): string {
  const member = findClinicMember(clinic, memberId)
  if (member) return `${member.nome} · CRO ${member.cro}`
  if (clinic.equipe?.length) {
    return clinic.equipe.map(m => `${m.nomeCurto} · CRO ${m.cro}`).join('  |  ')
  }
  return clinic.croResumo ?? ''
}

export function mapsUrl(endereco: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
}
