/**
 * Configuração white-label multi-tenant: uma entrada por clínica, mapeada pelo slug da URL
 * (odontoguia.app/<slug>). Para cadastrar uma clínica nova, copie um bloco, troque os dados
 * e o tema. Nada aqui identifica pacientes: são só dados públicos da clínica.
 */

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
  /** Marca sem logo próprio: o dente do portal (padrão) ou o monograma com as iniciais. */
  marca?: 'dente' | 'monograma'
  /** Somente dígitos, com DDI e DDD (ex.: 5511999990000). */
  whatsapp: string
  /** Link da agenda online. Vazio: o botão abre o WhatsApp pedindo um horário. */
  linkAgenda: string
  linkGoogleAvaliacao: string
  endereco: string
  orientacoesChegada: string
  /** Título da tela inicial (padrão: "Cuidado Diário"). */
  headline?: string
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

export const clinics: Record<string, Clinic> = {
  'instituto-alencar': {
    slug: 'instituto-alencar',
    aliases: ['dr-alencar', 'alencar'],
    nome: 'Instituto Alencar',
    subtitulo: 'Reabilitação',
    iniciaisMonograma: 'IA',
    whatsapp: '5511900000001',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Instituto+Alencar+Reabilita%C3%A7%C3%A3o',
    endereco: 'Av. Paulista, 1200 · conj. 84 · São Paulo',
    orientacoesChegada: 'Estacionamento no local. Chegue 10 minutos antes para o cadastro na recepção.',
    headline: 'Cuidado Diário',
  },
  'dra-clara-mendes': {
    slug: 'dra-clara-mendes',
    aliases: ['dra-clara'],
    nome: 'Dra. Clara Mendes',
    subtitulo: 'DTM & Estética',
    iniciaisMonograma: 'CM',
    whatsapp: '5511900000002',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Dra+Clara+Mendes+DTM',
    endereco: 'Rua Oscar Freire, 380 · sala 12 · São Paulo',
    orientacoesChegada: 'Há manobrista na porta. Se vier de metrô, a estação Oscar Freire fica a 4 minutos a pé.',
    headline: 'Seu Cuidado',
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
    whatsapp: '5511900000003',
    linkAgenda: '',
    linkGoogleAvaliacao: 'https://www.google.com/maps/search/?api=1&query=Cl%C3%ADnica+Nobre+Implantes',
    endereco: 'Al. Santos, 2100 · 6º andar · São Paulo',
    orientacoesChegada: 'Entrada pela recepção do edifício; informe o nome da clínica na portaria.',
    headline: 'Seu Cuidado',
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
