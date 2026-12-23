/**
 * Práticas do Alívio Somático, adaptadas 1:1 das práticas do Fractal (Spanda) para linguagem
 * secular e odontológica. Cada prática é uma linha do tempo de segmentos: a fala de cada
 * segmento (roteiro TTS) começa no início dele e, nos trechos ritmados, deixas curtas marcam
 * as fases da respiração nos primeiros ciclos.
 *
 * Este arquivo não importa nada em tempo de execução: o script de áudio
 * (scripts/generate-audio.mjs) lê os mesmos roteiros e monta o MP3 com a mesma linha do tempo
 * que o player usa, para voz e animação andarem juntas.
 */

export type SceneId = 'mandibula' | 'ritmo' | 'zumbido' | 'sono' | 'alternada' | 'represa'

export type Focus =
  | 'rosto' | 'labios' | 'dentes' | 'lingua' | 'masseter' | 'temporas' | 'ombros'
  | 'testa' | 'garganta' | 'peito' | 'abdomen' | 'base' | 'corpo' | 'nariz'

export type Rhythm = {
  inspira: number
  expira: number
  /** Pausa com ar (desligada por padrão: nada de retenções longas). */
  segura?: number
  /** Expiração com zumbido nasal baixo (Bhramari adaptado). */
  marca?: 'zumbido'
  /** Alterna as narinas: entra por uma, sai pela outra (Nadi Shodhana adaptado, sem retenção). */
  narinas?: boolean
}

export type Segment = {
  id: string
  /** Título curto exibido como legenda da etapa. */
  titulo: string
  /** Fala da etapa (roteiro TTS). Pode ser vazia nos trechos só ritmados. */
  fala: string
  segundos: number
  foco?: Focus
  ritmo?: Rhythm
  /** Quantos ciclos iniciais recebem deixas de voz ("Inspire pelo nariz", "Solte devagar"). */
  deixas?: number
  /** Trecho de silêncio (sem som guia). */
  silencio?: boolean
}

export type PracticeIcon = 'waves' | 'circle-dashed' | 'wind' | 'moon' | 'timer' | 'arrow-left-right'

export type Practice = {
  id: string
  titulo: string
  /** Linha abaixo do título no player ("Respiração guiada"). */
  tipo: string
  resumo: string
  minutos: number
  icone: PracticeIcon
  cena: SceneId
  /** Marca a prática como complementar (opcional). */
  complementar?: boolean
  /** Aviso mostrado antes de começar. */
  aviso?: string
  /** 'opcional': começa sem música de fundo; só toca (baixa) se a pessoa ligar no botão. */
  musica?: 'opcional'
  /** Som ambiente em loop durante a prática (ex.: o marulho da represa). */
  ambiente?: string
  /** Mostra os botões de desligar a voz e de esconder o texto na tela. */
  ajustesVideo?: boolean
  /** Duração ajustável em minutos. */
  configuravel?: {min: number; max: number; padrao: number}
  /** Nota fixa na base do player. */
  nota: string
  /** De onde veio no Fractal (Spanda) e o que mudou. */
  origemFractal: {tecnica: string; referencia: string; adaptacao: string}
  segmentos: Segment[]
  /** Roteiro completo, para exportação/revisão. Calculado a partir dos segmentos. */
  roteiroTTS: string
}

/* ── Deixas curtas de fase ──────────────────────────────────────────── */

export type CueKey =
  | 'inspire' | 'solte' | 'zumbido' | 'segure'
  | 'inspire-esquerda' | 'solte-direita' | 'inspire-direita' | 'solte-esquerda'

export const CUES: Record<CueKey, string> = {
  inspire: 'Inspire pelo nariz',
  solte: 'Solte devagar',
  zumbido: 'Solte com um zumbido suave',
  segure: 'Pausa leve',
  'inspire-esquerda': 'Inspire pela esquerda',
  'solte-direita': 'Solte pela direita',
  'inspire-direita': 'Inspire pela direita',
  'solte-esquerda': 'Solte pela esquerda',
}

export type BreathPhase = 'inhale' | 'hold' | 'exhale'
export type CyclePhase = {phase: BreathPhase; seconds: number; cue: CueKey; open: 'left' | 'right' | 'both'; mark: '' | 'zumbido'}

/** Fases de um ciclo do ritmo. A alternada começa de pulmões vazios, pela esquerda. */
export function cyclePhases(r: Rhythm): CyclePhase[] {
  if (r.narinas) {
    return [
      {phase: 'inhale', seconds: r.inspira, cue: 'inspire-esquerda', open: 'left', mark: ''},
      {phase: 'exhale', seconds: r.expira, cue: 'solte-direita', open: 'right', mark: ''},
      {phase: 'inhale', seconds: r.inspira, cue: 'inspire-direita', open: 'right', mark: ''},
      {phase: 'exhale', seconds: r.expira, cue: 'solte-esquerda', open: 'left', mark: ''},
    ]
  }
  const out: CyclePhase[] = [{phase: 'inhale', seconds: r.inspira, cue: 'inspire', open: 'both', mark: ''}]
  if (r.segura) out.push({phase: 'hold', seconds: r.segura, cue: 'segure', open: 'both', mark: ''})
  out.push({phase: 'exhale', seconds: r.expira, cue: r.marca === 'zumbido' ? 'zumbido' : 'solte', open: 'both', mark: r.marca ?? ''})
  return out
}

/* ── Práticas ───────────────────────────────────────────────────────── */

const withScript = (p: Omit<Practice, 'roteiroTTS'>): Practice => ({
  ...p,
  roteiroTTS: p.segmentos.map(s => s.fala).filter(Boolean).join('\n\n'),
})

const DESACELERAR: Rhythm = {inspira: 4, expira: 6}

export const soltarMandibula = withScript({
  id: 'soltar-mandibula',
  titulo: 'Soltar a Mandíbula',
  tipo: 'Escaneamento orofacial',
  resumo: 'Escaneamento orofacial rápido',
  minutos: 3,
  icone: 'waves',
  cena: 'mandibula',
  nota: 'Dentes afastados • Ombros soltos',
  origemFractal: {
    tecnica: 'Body Scan',
    referencia: 'Fractal-Apk · src/content/practices.ts#relaxamento-muscular',
    adaptacao: 'Varredura reduzida à boca, ao rosto, à nuca e aos ombros, com a postura de repouso mandibular (lábios juntos, dentes afastados, língua leve).',
  },
  segmentos: [
    {id: 'chegar', titulo: 'Chegar', foco: 'rosto', segundos: 18,
      fala: 'Encontre uma posição confortável, com as costas apoiadas. Respire pelo nariz, no seu ritmo. Vamos soltar o rosto, parte por parte.'},
    {id: 'labios', titulo: 'Lábios', foco: 'labios', segundos: 22,
      fala: 'Comece pelos lábios. Deixe que se encostem de leve, sem pressão, como quem descansa.'},
    {id: 'dentes', titulo: 'Dentes afastados', foco: 'dentes', segundos: 30,
      fala: 'Agora, os dentes. Deixe que se afastem um pouco por dentro, como se coubesse um pequeno espaço entre eles. Lábios juntos, dentes separados. É assim que a mandíbula descansa.'},
    {id: 'lingua', titulo: 'Língua leve', foco: 'lingua', segundos: 26,
      fala: 'Leve a atenção à língua. Deixe que ela repouse macia, com a ponta tocando de leve o céu da boca, logo atrás dos dentes da frente, sem empurrar.'},
    {id: 'masseter', titulo: 'Laterais do rosto', foco: 'masseter', segundos: 30, ritmo: DESACELERAR,
      fala: 'Agora, as laterais do rosto, logo à frente das orelhas. É ali que fica o músculo que fecha a boca. A cada saída do ar, imagine esse ponto amolecendo. Se notar um aperto, apenas note: perceber já é o começo de soltar.'},
    {id: 'temporas', titulo: 'Têmporas', foco: 'temporas', segundos: 20, ritmo: DESACELERAR,
      fala: 'Suba para as têmporas, dos dois lados da testa. Deixe essa região se alargar, como se a pele ficasse mais macia.'},
    {id: 'ombros', titulo: 'Nuca e ombros', foco: 'ombros', segundos: 20, ritmo: DESACELERAR,
      fala: 'Desça pela nuca e deixe os ombros caírem, longe das orelhas. O pescoço fica longo e solto.'},
    {id: 'fechar', titulo: 'Levar para o dia', foco: 'rosto', segundos: 14,
      fala: 'Lábios juntos, dentes afastados, língua leve. Leve esse jeito de repousar a boca para o resto do seu dia.'},
  ],
})

const IGUAL: Rhythm = {inspira: 4, expira: 4}

export const ansiedadePreConsulta = withScript({
  id: 'ansiedade-pre-consulta',
  titulo: 'Ansiedade Pré-Consulta',
  tipo: 'Respiração guiada',
  resumo: 'Respiração lenta para a sala de espera',
  minutos: 2,
  icone: 'circle-dashed',
  cena: 'ritmo',
  nota: 'Dentes afastados • Ombros soltos',
  origemFractal: {
    tecnica: 'Sama Vritti (respiração igualada)',
    referencia: 'Fractal-Apk · src/content/practices.ts#respiracao-quadrada',
    adaptacao: 'Ritmo 4s/4s sem retenções, pensado para a sala de espera, com micro-frases de aceitação (ACT) no lugar da teoria.',
  },
  segmentos: [
    {id: 'chegar', titulo: 'Chegar', foco: 'peito', segundos: 16,
      fala: 'Você está na sala de espera, e está tudo bem. Apoie as costas e os pés no chão. Vamos respirar num ritmo igual: quatro tempos para entrar, quatro para sair.'},
    {id: 'ritmo-1', titulo: 'Quatro e quatro', foco: 'peito', segundos: 24, ritmo: IGUAL, deixas: 3, fala: ''},
    {id: 'ritmo-2', titulo: 'Pensamentos podem ficar', foco: 'peito', segundos: 24, ritmo: IGUAL,
      fala: 'Se vier algum pensamento sobre a consulta, tudo bem. Deixe que ele fique, e volte para a contagem.'},
    {id: 'ritmo-3', titulo: 'Ombros descem', foco: 'ombros', segundos: 24, ritmo: IGUAL,
      fala: 'Note os ombros. A cada saída do ar, deixe que desçam um pouco. Dentes afastados, mandíbula solta.'},
    {id: 'ritmo-4', titulo: 'O corpo desacelera', foco: 'abdomen', segundos: 24, ritmo: IGUAL,
      fala: 'A respiração lenta avisa ao corpo que ele pode desacelerar. Siga no mesmo ritmo.'},
    {id: 'fechar', titulo: 'Voltar', foco: 'peito', segundos: 8,
      fala: 'Volte ao respirar natural. Use esse ritmo sempre que quiser.'},
  ],
})

const ZUMBIDO: Rhythm = {inspira: 4, expira: 6, marca: 'zumbido'}

export const zumbidoSuave = withScript({
  id: 'zumbido-suave',
  titulo: 'Desacelerar com Zumbido Suave',
  tipo: 'Expiração com som nasal suave',
  resumo: 'Descompressão com som nasal suave',
  minutos: 3,
  icone: 'wind',
  cena: 'zumbido',
  nota: 'Dentes afastados • Garganta solta',
  origemFractal: {
    tecnica: 'Bhramari (sopro da abelha)',
    referencia: 'Fractal-Apk · HoloFace.tsx#bhramari',
    adaptacao: 'Zumbido baixo e confortável, sempre com os dentes afastados e sem força na garganta; sem mãos nos ouvidos e sem termos tradicionais.',
  },
  segmentos: [
    {id: 'chegar', titulo: 'Chegar', foco: 'rosto', segundos: 20,
      fala: 'Sente-se com a coluna alta e os ombros soltos. Nesta prática, você vai soltar o ar com um zumbido baixinho pelo nariz, como um mmm suave.'},
    {id: 'tecnica', titulo: 'Dentes afastados', foco: 'dentes', segundos: 20,
      fala: 'Lábios encostados de leve e dentes afastados por dentro. A garganta fica solta. O som é baixo e confortável, sem nenhuma força.'},
    {id: 'zumbido-1', titulo: 'Zumbido suave', foco: 'labios', segundos: 30, ritmo: ZUMBIDO, deixas: 2, fala: ''},
    {id: 'zumbido-2', titulo: 'A vibração', foco: 'rosto', segundos: 30, ritmo: ZUMBIDO,
      fala: 'Sinta a vibração leve nos lábios, no nariz e no rosto.'},
    {id: 'zumbido-3', titulo: 'Sem força', foco: 'dentes', segundos: 30, ritmo: ZUMBIDO,
      fala: 'Se a garganta apertar, deixe o som mais baixo. Dentes sempre afastados.'},
    {id: 'zumbido-4', titulo: 'Mais alguns ciclos', foco: 'rosto', segundos: 30, ritmo: ZUMBIDO,
      fala: 'Perceba o zumbido acalmando o ritmo do corpo. Mais alguns ciclos.'},
    {id: 'fechar', titulo: 'Silêncio', foco: 'rosto', segundos: 20,
      fala: 'Agora deixe o som terminar. Respire em silêncio e observe a sensação no rosto e na cabeça.'},
  ],
})

export const antesDeDormir = withScript({
  id: 'antes-de-dormir',
  titulo: 'Antes de Dormir',
  tipo: 'Relaxamento progressivo',
  resumo: 'Relaxamento progressivo para bruxismo',
  minutos: 10,
  icone: 'moon',
  cena: 'sono',
  nota: 'Dentes afastados • Corpo pesado',
  origemFractal: {
    tecnica: 'Yoga Nidra',
    referencia: 'Fractal-Apk · src/content/practices.ts#nsdr-descanso',
    adaptacao: 'Relaxamento progressivo da cabeça aos pés com parada longa na mandíbula, para bruxismo do sono e dor orofacial; sem visualizações tradicionais.',
  },
  segmentos: [
    {id: 'deitar', titulo: 'Deitar', foco: 'corpo', segundos: 40,
      fala: 'Deite-se de barriga para cima ou de lado, como for mais confortável. Deixe a cabeça bem apoiada. Nos próximos minutos, não há nada para resolver. Apenas escute e deixe o corpo pesar.'},
    {id: 'frase', titulo: 'Uma frase para a noite', foco: 'corpo', segundos: 30,
      fala: 'Escolha uma frase simples para esta noite, como: hoje eu posso descansar. Repita em silêncio, uma vez, e solte.'},
    {id: 'respirar', titulo: 'Saída do ar mais longa', foco: 'peito', segundos: 60, ritmo: DESACELERAR, deixas: 2,
      fala: 'Agora, alongue um pouco a saída do ar. Entra em quatro, sai em seis, sem esforço.'},
    {id: 'testa', titulo: 'Testa e olhos', foco: 'testa', segundos: 40,
      fala: 'Leve a atenção à testa. Deixe que ela se alise. Os olhos ficam pesados, soltos e quietos.'},
    {id: 'mandibula', titulo: 'Mandíbula', foco: 'dentes', segundos: 50,
      fala: 'Agora, a mandíbula. Muitas vezes ela aperta durante o sono, sem percebermos. Deixe os dentes se afastarem, os lábios encostados de leve, a língua macia. Cada vez que notar um aperto, solte de novo, com gentileza.'},
    {id: 'garganta', titulo: 'Garganta e pescoço', foco: 'garganta', segundos: 35,
      fala: 'Solte a garganta e o pescoço. O ar passa livre, sem esforço.'},
    {id: 'ombros', titulo: 'Ombros e braços', foco: 'ombros', segundos: 45,
      fala: 'Os ombros descem. Os braços ficam pesados e apoiados. As mãos se abrem.'},
    {id: 'peito', titulo: 'Peito', foco: 'peito', segundos: 45,
      fala: 'Sinta o peito subir e descer sozinho. Você não precisa fazer nada para respirar.'},
    {id: 'abdomen', titulo: 'Barriga', foco: 'abdomen', segundos: 45,
      fala: 'A barriga se solta por inteiro. A cada saída do ar, o corpo afunda um pouco mais no colchão.'},
    {id: 'base', titulo: 'Quadris e pernas', foco: 'base', segundos: 45,
      fala: 'Os quadris, as pernas e os pés ficam pesados e quentes. O corpo todo descansa.'},
    {id: 'inteiro', titulo: 'O corpo inteiro', foco: 'corpo', segundos: 70,
      fala: 'Agora sinta o corpo inteiro, da cabeça aos pés, como uma só onda de calma. Se surgirem pensamentos, deixe que passem como nuvens. Volte sempre para o peso do corpo.'},
    {id: 'final', titulo: 'Boa noite', foco: 'corpo', segundos: 95, silencio: true,
      fala: 'Fique assim, respirando devagar. Dentes afastados, corpo pesado. Se o sono chegar, deixe vir. Boa noite.'},
  ],
})

/** Respiração da pausa: sem pressa, saída mais longa que a entrada, guiada pelo som de sopro. */
const PAUSA: Rhythm = {inspira: 4, expira: 6}

/**
 * A pausa em silêncio tem duração ajustável (2 a 5 min): os segmentos saem desta função.
 * Voz calma do começo ao fim sobre o vídeo da represa; entre as falas, só o sopro guia o ar.
 * O trecho ritmado sempre soma um múltiplo de 10 s (um ciclo de 4 + 6), para terminar ao fim de
 * uma expiração.
 */
export function pausaSegmentos(minutos: number): Segment[] {
  const m = Math.round(Math.min(5, Math.max(2, minutos)))
  const total = m * 60
  const respire = (id: string, segundos: number): Segment[] =>
    segundos > 0 ? [{id, titulo: 'Respire', foco: 'rosto', segundos, ritmo: PAUSA, fala: ''}] : []

  const chegar: Segment = {id: 'chegar', titulo: 'Chegar', foco: 'rosto', segundos: 15,
    fala: 'Encontre uma posição confortável. Deixe os olhos pousarem na água ou, se preferir, feche-os.'}
  const postura: Segment = {id: 'postura', titulo: 'Postura', foco: 'rosto', segundos: 20, ritmo: PAUSA,
    fala: 'Lábios juntos, dentes afastados, língua leve. Os ombros descem um pouco.'}
  const sopro: Segment = {id: 'sopro', titulo: 'O sopro', foco: 'nariz', segundos: 20, ritmo: PAUSA,
    fala: 'Siga o som do sopro: o ar entra pelo nariz quando ele sobe e sai devagar quando ele desce.'}
  const mandibula: Segment = {id: 'mandibula', titulo: 'Mandíbula', foco: 'masseter', segundos: 20, ritmo: PAUSA,
    fala: 'A cada saída de ar, a mandíbula fica um pouco mais pesada. Nada precisa ser feito.'}
  const agua: Segment = {id: 'agua', titulo: 'A água', foco: 'corpo', segundos: 20, ritmo: PAUSA,
    fala: 'Como a água da represa, a respiração vai e volta, no seu tempo, sem pressa.'}
  const distrair: Segment = {id: 'distrair', titulo: 'Voltar ao sopro', foco: 'rosto', segundos: 20, ritmo: PAUSA,
    fala: 'Se a mente se distrair, tudo bem. Volte ao som do sopro e ao movimento da água.'}
  const rosto: Segment = {id: 'rosto', titulo: 'Rosto macio', foco: 'temporas', segundos: 20, ritmo: PAUSA,
    fala: 'Note o rosto mais macio: a testa, as têmporas e o espaço entre os dentes.'}
  const voltar: Segment = {id: 'voltar', titulo: 'Voltar', foco: 'rosto', segundos: 15,
    fala: 'Deixe a respiração voltar ao seu ritmo. Mexa os dedos e, quando quiser, siga o seu dia.'}

  const meio = [mandibula, ...(m >= 3 ? [agua] : []), ...(m >= 4 ? [distrair] : []), rosto]
  const fixo = [chegar, postura, sopro, ...meio, voltar].reduce((s, x) => s + x.segundos, 0)
  const livre = Math.max(0, total - fixo)
  const a = Math.round(livre / 30) * 10
  const b = Math.min(livre - a, Math.round(livre / 30) * 10)
  const c = livre - a - b

  return [
    chegar, postura, sopro,
    ...respire('respire-1', a),
    ...meio.slice(0, -1),
    ...respire('respire-2', b),
    meio[meio.length - 1],
    ...respire('respire-3', c),
    voltar,
  ]
}

export const pausaSilencio = withScript({
  id: 'pausa-silencio',
  titulo: 'Pausa em Silêncio',
  tipo: 'Pausa guiada · represa',
  resumo: 'Água em movimento, voz calma e um sopro que guia o ar',
  minutos: 3,
  icone: 'timer',
  cena: 'represa',
  musica: 'opcional',
  ambiente: '/audio/ambiente/represa.mp3',
  ajustesVideo: true,
  configuravel: {min: 2, max: 5, padrao: 3},
  nota: 'Lábios juntos • Dentes afastados',
  origemFractal: {
    tecnica: 'Zazen (silêncio guiado pelo timer)',
    referencia: 'Fractal-Apk · src/content/practices.ts#samurai-zen',
    adaptacao: 'Vídeo da represa em loop com o som da água, narração calma (que pode ser desligada) do começo ao fim e um sopro leve guiando 4 s de entrada e 6 s de saída do ar; sem música, a não ser que a pessoa ligue; duração de 2 a 5 minutos.',
  },
  segmentos: pausaSegmentos(3),
})

const ALTERNADA: Rhythm = {inspira: 4, expira: 4, narinas: true}

export const respiracaoAlternada = withScript({
  id: 'respiracao-alternada',
  titulo: 'Respiração Alternada Nasal',
  tipo: 'Respiração guiada · complementar',
  resumo: 'Uma narina de cada vez, sem prender o ar',
  minutos: 3,
  icone: 'arrow-left-right',
  cena: 'alternada',
  complementar: true,
  aviso: 'Pule esta prática se o nariz estiver congestionado ou se você fez cirurgia nasal ou de seio maxilar (como levantamento de seio) recentemente. Aqui não se prende o ar.',
  nota: 'Toque leve • Sem prender o ar',
  origemFractal: {
    tecnica: 'Nadi Shodhana (respiração alternada)',
    referencia: 'Fractal-Apk · src/features/praticas/nadi.ts (preset iniciante 1:0:1)',
    adaptacao: 'Começa de pulmões vazios, a expiração troca para a narina oposta e não há retenção; aviso para congestão e pós-op nasal/sinusal.',
  },
  segmentos: [
    {id: 'preparar', titulo: 'Preparar a mão', foco: 'nariz', segundos: 26,
      fala: 'Sente-se com a coluna alta. Leve a mão direita ao rosto: o polegar fecha a narina direita, e o anelar, a esquerda. Toque leve, sem apertar. Agora, solte todo o ar pelas duas narinas.'},
    {id: 'ciclo-1', titulo: 'Uma narina de cada vez', foco: 'nariz', segundos: 32, ritmo: ALTERNADA, deixas: 2, fala: ''},
    {id: 'ciclo-2', titulo: 'Entra, troca, sai', foco: 'nariz', segundos: 32, ritmo: ALTERNADA,
      fala: 'Siga no seu ritmo. Sem prender o ar: entra, troca, sai.'},
    {id: 'ciclo-3', titulo: 'Toque leve', foco: 'nariz', segundos: 32, ritmo: ALTERNADA,
      fala: 'Toque leve no nariz. Rosto e ombros soltos, dentes afastados.'},
    {id: 'ciclo-4', titulo: 'Últimos ciclos', foco: 'nariz', segundos: 32, ritmo: ALTERNADA,
      fala: 'Mais dois ciclos. Termine soltando o ar pela esquerda.'},
    {id: 'fechar', titulo: 'As duas narinas', foco: 'nariz', segundos: 26,
      fala: 'Baixe a mão. Respire pelas duas narinas, devagar, e observe o equilíbrio entre os dois lados.'},
  ],
})

export const practices: Practice[] = [
  soltarMandibula,
  ansiedadePreConsulta,
  zumbidoSuave,
  antesDeDormir,
  pausaSilencio,
  respiracaoAlternada,
]

export const findPractice = (id: string | null | undefined) => practices.find(p => p.id === id)

/** Segmentos para a duração escolhida (só a pausa em silêncio é ajustável). */
export function segmentsFor(practice: Practice, minutos?: number): Segment[] {
  if (practice.configuravel && minutos) return pausaSegmentos(minutos)
  return practice.segmentos
}

/** Arquivo MP3 pré-gerado: /audio/<id>.mp3 (a pausa tem um arquivo por duração). */
export function audioFileFor(practice: Practice, minutos?: number): string {
  if (practice.configuravel) return `/audio/${practice.id}-${minutos ?? practice.configuravel.padrao}.mp3`
  return `/audio/${practice.id}.mp3`
}

export const totalSeconds = (segments: readonly Segment[]) => segments.reduce((sum, s) => sum + s.segundos, 0)
