/**
 * Guia Pós-Op: cuidados práticos por procedimento e fase. Linguagem simples, sem prescrever
 * medicamentos nem doses: o paciente segue sempre a receita entregue pelo dentista.
 * A clínica pode revisar os textos aqui sem mexer nas telas.
 */

export type ProcedureId = 'extracao' | 'implante' | 'canal' | 'gengiva'
export type PhaseId = '24h' | '48-72h' | '7d'

export type CareItem = {id: string; titulo: string; detalhe: string}

export type Procedure = {
  id: ProcedureId
  /** Rótulo da aba. */
  rotulo: string
  /** Nome usado nas mensagens (WhatsApp). */
  nome: string
  fases: Record<PhaseId, {titulo: string; itens: CareItem[]}>
  /** Sinais que pedem contato com a clínica. */
  sinais: string[]
}

export const PHASES: {id: PhaseId; rotulo: string}[] = [
  {id: '24h', rotulo: '24h'},
  {id: '48-72h', rotulo: '48–72h'},
  {id: '7d', rotulo: '7 dias'},
]

/** Aceita variações nos links enviados pela clínica (?fase=48h, ?fase=7dias…). */
export function parsePhase(value: string | null): PhaseId | undefined {
  if (!value) return undefined
  const v = value.toLowerCase().replace(/\s/g, '')
  if (v === '24h' || v === '1d' || v === '24') return '24h'
  if (['48h', '72h', '48-72h', '48-72', '2d', '3d', '48'].includes(v)) return '48-72h'
  if (['7d', '7dias', '7-dias', '1semana', 'semana', '7'].includes(v)) return '7d'
  return undefined
}

export function parseProcedure(value: string | null): ProcedureId | undefined {
  if (!value) return undefined
  const v = value.toLowerCase()
  if (['extracao', 'extração', 'siso', 'exodontia'].includes(v)) return 'extracao'
  if (v === 'implante' || v === 'implantes') return 'implante'
  if (['canal', 'endo', 'endodontia'].includes(v)) return 'canal'
  if (['gengiva', 'limpeza', 'raspagem', 'periodontia'].includes(v)) return 'gengiva'
  return undefined
}

const receita: CareItem = {
  id: 'receita',
  titulo: 'Siga a receita do seu dentista',
  detalhe: 'Tome os medicamentos exatamente nos horários indicados por ele. Não use remédios por conta própria.',
}

const semFumo: CareItem = {
  id: 'sem-fumo',
  titulo: 'Sem cigarro e sem álcool',
  detalhe: 'Os dois atrasam a cicatrização e aumentam o risco de inflamação.',
}

const SINAIS_GERAIS = [
  'Febre acima de 38 °C',
  'Inchaço que aumenta depois do 3º dia',
  'Sangramento que não cede com pressão',
  'Dor forte que piora a cada dia',
  'Dificuldade para abrir a boca ou engolir',
  'Pancada ou trauma na região',
]

export const procedures: Record<ProcedureId, Procedure> = {
  extracao: {
    id: 'extracao',
    rotulo: 'Extração / Siso',
    nome: 'extração',
    fases: {
      '24h': {
        titulo: 'Cuidados das primeiras 24 horas',
        itens: [
          {id: 'gaze', titulo: 'Gaze mordida pelo tempo indicado', detalhe: 'Pressão firme e contínua ajuda a formar o coágulo. Troque só se encharcar.'},
          {id: 'gelo', titulo: 'Compressa gelada', detalhe: '15 min com pausas de 15 min, por fora do rosto, do lado operado.'},
          {id: 'frio', titulo: 'Alimentação fria e macia', detalhe: 'Líquidos, sorvetes sem pedaços, iogurte e caldos frios. Evite canudos.'},
          {id: 'coagulo', titulo: 'Não bochechar nem cuspir com força', detalhe: 'Isso protege o coágulo, que é o curativo natural do local.'},
          {id: 'repouso', titulo: 'Repouso com a cabeça elevada', detalhe: 'Evite esforço físico e durma com um travesseiro a mais.'},
          receita,
          semFumo,
        ],
      },
      '48-72h': {
        titulo: 'Do 2º ao 3º dia',
        itens: [
          {id: 'pico', titulo: 'Inchaço no máximo, depois diminui', detalhe: 'É esperado que o inchaço chegue ao pico por volta do 2º ou 3º dia.'},
          {id: 'morna', titulo: 'Compressa morna, se o dentista orientou', detalhe: 'A partir do 3º dia o calor suave ajuda a desinchar.'},
          {id: 'escova', titulo: 'Escove todos os dentes normalmente', detalhe: 'Com escova macia e cuidado redobrado perto da região operada.'},
          {id: 'macia', titulo: 'Alimentação morna e macia', detalhe: 'Purês, ovos, massas. Mastigue do lado oposto à cirurgia.'},
          receita,
        ],
      },
      '7d': {
        titulo: 'Cuidados · 7 dias',
        itens: [
          {id: 'delicada', titulo: 'Escovação delicada na área', detalhe: 'Mantenha a higiene cuidadosa ao redor.'},
          {id: 'normal', titulo: 'Alimentação normal aos poucos', detalhe: 'Evite alimentos muito duros ou crocantes por mais alguns dias.'},
          {id: 'retorno', titulo: 'Retorno para revisão', detalhe: 'Remoção de suturas e avaliação da cicatrização.'},
        ],
      },
    },
    sinais: [...SINAIS_GERAIS, 'Dor que volta forte entre o 3º e o 5º dia ou gosto ruim persistente'],
  },
  implante: {
    id: 'implante',
    rotulo: 'Implante',
    nome: 'implante',
    fases: {
      '24h': {
        titulo: 'Cuidados das primeiras 24 horas',
        itens: [
          {id: 'gelo', titulo: 'Compressa gelada', detalhe: '15 min com pausas de 15 min, por fora do rosto, na região do implante.'},
          {id: 'frio', titulo: 'Alimentação fria e pastosa', detalhe: 'Nada de mastigar sobre o implante. Evite canudos.'},
          {id: 'tocar', titulo: 'Não mexa no local', detalhe: 'Evite tocar com a língua ou os dedos e não puxe o lábio para olhar.'},
          {id: 'coagulo', titulo: 'Sem bochechos fortes', detalhe: 'Não cuspa com força nas primeiras 24 horas.'},
          {id: 'repouso', titulo: 'Repouso com a cabeça elevada', detalhe: 'Sem academia ou esforço físico por enquanto.'},
          receita,
          semFumo,
        ],
      },
      '48-72h': {
        titulo: 'Do 2º ao 3º dia',
        itens: [
          {id: 'higiene', titulo: 'Higiene suave ao redor', detalhe: 'Escova ultramacia, com movimentos leves, conforme a orientação recebida.'},
          {id: 'macia', titulo: 'Alimentação morna e macia', detalhe: 'Mastigue do lado oposto ao implante.'},
          {id: 'protese', titulo: 'Prótese provisória: só como orientado', detalhe: 'Se usa prótese removível, siga quando e como recolocar.'},
          receita,
        ],
      },
      '7d': {
        titulo: 'Cuidados · 7 dias',
        itens: [
          {id: 'integra', titulo: 'O osso ainda está se integrando', detalhe: 'Evite alimentos duros sobre a região até a liberação do dentista.'},
          {id: 'higiene', titulo: 'Higiene caprichada', detalhe: 'Escova macia e fio com delicadeza ao redor, todos os dias.'},
          {id: 'retorno', titulo: 'Retorno para revisão', detalhe: 'Avaliação da gengiva e remoção de suturas, quando houver.'},
          semFumo,
        ],
      },
    },
    sinais: [...SINAIS_GERAIS, 'Sensação de algo solto no implante', 'Dormência no lábio ou no queixo que continua no dia seguinte'],
  },
  canal: {
    id: 'canal',
    rotulo: 'Canal',
    nome: 'tratamento de canal',
    fases: {
      '24h': {
        titulo: 'Cuidados das primeiras 24 horas',
        itens: [
          {id: 'anestesia', titulo: 'Espere a anestesia passar para comer', detalhe: 'Assim você não morde o lábio, a bochecha ou a língua sem perceber.'},
          {id: 'lado', titulo: 'Mastigue do outro lado', detalhe: 'O dente está com restauração provisória e ainda sensível.'},
          {id: 'sensivel', titulo: 'Sensibilidade ao morder é comum', detalhe: 'Costuma diminuir aos poucos nos primeiros dias.'},
          receita,
        ],
      },
      '48-72h': {
        titulo: 'Do 2º ao 3º dia',
        itens: [
          {id: 'diminui', titulo: 'O desconforto deve diminuir', detalhe: 'A cada dia o dente fica mais confortável.'},
          {id: 'higiene', titulo: 'Escova e fio normalmente', detalhe: 'Com cuidado para não puxar o provisório com o fio.'},
          {id: 'pegajoso', titulo: 'Nada de duro ou pegajoso', detalhe: 'Chiclete, balas e castanhas podem soltar ou quebrar o provisório.'},
        ],
      },
      '7d': {
        titulo: 'Cuidados · 7 dias',
        itens: [
          {id: 'definitiva', titulo: 'Agende a restauração definitiva', detalhe: 'O dente tratado precisa dela (ou de uma coroa) para não fraturar.'},
          {id: 'provisorio', titulo: 'Confira o provisório', detalhe: 'Se notar que está gasto, solto ou quebrado, avise a clínica.'},
          {id: 'retorno', titulo: 'Retorno para revisão', detalhe: 'O dentista avalia o dente e planeja a etapa final.'},
        ],
      },
    },
    sinais: [...SINAIS_GERAIS, 'Inchaço no rosto ou na gengiva', 'Restauração provisória que caiu ou quebrou', 'Dente que toca antes dos outros ao morder'],
  },
  gengiva: {
    id: 'gengiva',
    rotulo: 'Gengiva / Limpeza',
    nome: 'tratamento de gengiva',
    fases: {
      '24h': {
        titulo: 'Cuidados das primeiras 24 horas',
        itens: [
          {id: 'sensivel', titulo: 'Sensibilidade ao frio é comum', detalhe: 'Tende a diminuir em poucos dias, à medida que a gengiva desinflama.'},
          {id: 'temperatura', titulo: 'Alimentos mornos ou frios', detalhe: 'Evite comidas muito quentes, ácidas ou apimentadas hoje.'},
          {id: 'escova', titulo: 'Escovação delicada', detalhe: 'Escova macia, movimentos curtos, sem esfregar com força.'},
          {id: 'cimento', titulo: 'Se houver curativo, não remova', detalhe: 'O cimento cirúrgico protege a gengiva até o retorno.'},
          receita,
        ],
      },
      '48-72h': {
        titulo: 'Do 2º ao 3º dia',
        itens: [
          {id: 'fio', titulo: 'Retome o fio dental com cuidado', detalhe: 'Deslize sem estalar contra a gengiva.'},
          {id: 'sangra', titulo: 'Sangramento leve pode acontecer', detalhe: 'Na escovação, e tende a diminuir com a higiene em dia.'},
          {id: 'enxague', titulo: 'Enxaguatório só se orientado', detalhe: 'Use apenas o que o dentista indicou, pelo tempo indicado.'},
          semFumo,
        ],
      },
      '7d': {
        titulo: 'Cuidados · 7 dias',
        itens: [
          {id: 'firme', titulo: 'Gengiva mais firme é sinal de melhora', detalhe: 'Menos sangramento e menos inchaço mostram que o cuidado está funcionando.'},
          {id: 'rotina', titulo: 'Rotina diária', detalhe: 'Escovação após as refeições e fio dental uma vez por dia.'},
          {id: 'manutencao', titulo: 'Retorno e manutenção', detalhe: 'Consultas periódicas mantêm o resultado.'},
        ],
      },
    },
    sinais: ['Sangramento que não para', 'Inchaço ou pus na gengiva', 'Febre acima de 38 °C', 'Dor que aumenta em vez de diminuir', 'Sensibilidade que impede de comer'],
  },
}

export const PROCEDURE_ORDER: ProcedureId[] = ['extracao', 'implante', 'canal', 'gengiva']
