/**
 * Higiene & Placa: o timer de escovação em 4 quadrantes e os guias de cuidado com
 * placas, alinhadores e próteses. Textos editáveis pela clínica.
 */

export type QuadrantId = 1 | 2 | 3 | 4

export const BRUSH_SECONDS = 120
export const QUADRANT_SECONDS = 30

/** Numeração odontológica (FDI): 1 superior direito, 2 superior esquerdo, 3 inferior esquerdo, 4 inferior direito. */
export const QUADRANTS: {id: QuadrantId; nome: string; dica: string}[] = [
  {id: 1, nome: 'Superior Direito', dica: 'Foco nos movimentos circulares suaves, com a escova inclinada na linha da gengiva.'},
  {id: 2, nome: 'Superior Esquerdo', dica: 'Escove por fora, por dentro e na superfície de mastigação, sem pressa.'},
  {id: 3, nome: 'Inferior Esquerdo', dica: 'Por dentro dos dentes de baixo, use a ponta da escova na vertical.'},
  {id: 4, nome: 'Inferior Direito', dica: 'Pressão leve: a escova faz o trabalho, não a força.'},
]

export const FINISH_TIP = 'Pronto! Finalize escovando a língua de trás para a frente e use o fio dental.'

export type GuideItem = {id: string; titulo: string; detalhe?: string}
export type Guide = {id: string; titulo: string; icone: 'brush' | 'floss' | 'shield' | 'aligner' | 'smile'; itens: GuideItem[]}

export const guides: Guide[] = [
  {
    id: 'escovacao',
    titulo: 'Escovação e língua',
    icone: 'brush',
    itens: [
      {id: 'duas-min', titulo: 'Escovar por 2 minutos, 2 a 3 vezes ao dia', detalhe: 'Use o timer: 30 segundos em cada quadrante.'},
      {id: 'macia', titulo: 'Escova macia, trocada a cada 3 meses', detalhe: 'Ou antes, se as cerdas abrirem.'},
      {id: 'fio', titulo: 'Fio dental uma vez por dia', detalhe: 'Em forma de "C" ao redor de cada dente, sem estalar na gengiva.'},
      {id: 'lingua', titulo: 'Limpar a língua de trás para a frente', detalhe: 'Com a escova ou um limpador próprio.'},
      {id: 'creme', titulo: 'Creme dental com flúor, quantidade de um grão de ervilha'},
    ],
  },
  {
    id: 'fio-dental',
    titulo: 'Como usar o fio dental',
    icone: 'floss',
    itens: [
      {id: 'comprimento', titulo: 'Separe cerca de 40 cm de fio', detalhe: 'Enrole a maior parte nos dedos médios, deixando alguns centímetros livres para trabalhar.'},
      {id: 'deslize', titulo: 'Deslize devagar entre os dentes', detalhe: 'Faça movimentos suaves de vai e vem, sem estalar o fio contra a gengiva.'},
      {id: 'formato-c', titulo: 'Abrace cada dente em formato de "C"', detalhe: 'Curve o fio na lateral de um dente, deslize até a linha da gengiva e repita no dente vizinho.'},
      {id: 'trecho-limpo', titulo: 'Use um trecho limpo a cada espaço', detalhe: 'Vá enrolando o fio usado num dedo e soltando fio limpo do outro.'},
      {id: 'frequencia', titulo: 'Ao menos uma vez por dia', detalhe: 'De preferência à noite, antes de dormir, para remover o que a escova não alcança.'},
    ],
  },
  {
    id: 'placa',
    titulo: 'Placa de bruxismo',
    icone: 'shield',
    itens: [
      {id: 'agua-fria', titulo: 'Lavar com água fria e sabão neutro', detalhe: 'Toda manhã, com uma escova macia separada.'},
      {id: 'sem-quente', titulo: 'Evitar água quente ou pasta abrasiva', detalhe: 'O calor deforma e a pasta risca o material.'},
      {id: 'estojo', titulo: 'Guardar no estojo arejado', detalhe: 'Seca, longe do sol e de animais de estimação.'},
      {id: 'consulta', titulo: 'Levar a placa nas consultas de revisão'},
    ],
  },
  {
    id: 'alinhadores',
    titulo: 'Alinhadores transparentes',
    icone: 'aligner',
    itens: [
      {id: 'horas', titulo: 'Usar 20 a 22 horas por dia', detalhe: 'Ou o tempo indicado pelo seu dentista.'},
      {id: 'tirar', titulo: 'Tirar para comer e beber algo além de água'},
      {id: 'escovar-antes', titulo: 'Escovar os dentes antes de recolocar'},
      {id: 'limpar', titulo: 'Limpar com água fria e escova macia', detalhe: 'Nunca com água quente.'},
      {id: 'troca', titulo: 'Trocar de alinhador na data combinada'},
    ],
  },
  {
    id: 'protese',
    titulo: 'Contenção ou prótese',
    icone: 'smile',
    itens: [
      {id: 'escovar', titulo: 'Escovar a peça todos os dias', detalhe: 'Escova própria e sabão neutro, sobre uma pia com água (evita quebrar se cair).'},
      {id: 'noite', titulo: 'Seguir a orientação de uso noturno', detalhe: 'Algumas próteses devem descansar fora da boca à noite.'},
      {id: 'umida', titulo: 'Guardar limpa, no estojo, como orientado'},
      {id: 'ajuste', titulo: 'Avisar a clínica se machucar ou ficar frouxa'},
    ],
  },
]

/** Lembretes .ics oferecidos na aba Guias & Placa. */
export const REMINDERS = [
  {id: 'escova-3m', titulo: 'Trocar a escova de dentes', meses: 3, rotulo: 'Trocar escova em 3 meses'},
  {id: 'revisao-6m', titulo: 'Agendar revisão odontológica', meses: 6, rotulo: 'Agendar revisão em 6 meses'},
] as const
