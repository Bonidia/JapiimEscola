// Tipos das respostas do back (só o que o front usa).

export type Perfil = 'PARTICIPANTE' | 'AUTOR' | 'ADMINISTRADOR'

export interface Usuario {
  id: string
  nomeCompleto: string
  email: string
  perfilAcesso: Perfil
}

// Resposta administrativa independente dos dados de autenticação.
export interface UsuarioAdministrativo {
  id: string
  nomeCompleto: string
  email: string
  perfilAcesso: Perfil
  ativo: boolean
  categoriaParticipante: string | null
}

export interface UsuariosAdministrativosResposta {
  itens: UsuarioAdministrativo[]
  total: number
  pagina: number
  porPagina: number
}

export interface ConviteUsuarioResposta {
  usuario: UsuarioAdministrativo
  emailEnviado: boolean
  token?: string
}

export interface Alternativa {
  id: string
  texto: string
}

export interface Questao {
  id: string
  enunciado: string
  alternativas: Alternativa[]
}

export interface Resposta {
  questaoId: string
  alternativaId: string
}

export interface Unidade {
  id: string
  ordem: number
  tipoConteudo: 'TEXTO' | 'IMAGEM' | 'SLIDE' | 'VIDEO'
  conteudoTexto: string | null
  urlMidia: string | null
}

export interface MicromoduloResumo {
  id: string
  titulo: string
  duracaoEstimadaMinutos: number | null
}

export interface Micromodulo extends MicromoduloResumo {
  unidadesConteudo: Unidade[]
}

export interface MicromoduloLista extends MicromoduloResumo {
  status?: 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO'
  totalUnidades: number
  totalFormacoes: number
}

export interface Formacao {
  id: string
  titulo: string
  descricao: string | null
  status?: 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO'
  totalMicromodulos?: number
  micromodulos?: (MicromoduloResumo & { ordem: number })[]
}

export interface ProgressoResumo {
  micromodulo: { id: string; titulo: string }
  percentualProgresso: number
  concluido: boolean
}

export interface ProgressoDetalhe {
  totalUnidades: number
  unidadesConcluidas: number
  percentualProgresso: number
  unidadeRetomada: { id: string; ordem: number } | null
  atividade: { id: string; obrigatoria: boolean; respondida: boolean } | null
  concluido: boolean
}

export type DiagnosticoEstado =
  | { jaRealizado: true; nota: string | number | null }
  | { jaRealizado: false; questoes: Questao[] }

export interface PerguntaAtividadeParticipante {
  id: string
  ordem: number
  enunciado: string
  alternativas: Alternativa[]
  resposta: {
    alternativaId: string
    feedbackGerado: string
    dataResposta: string
    acertou: boolean
  } | null
}

export interface AtividadeEstado {
  atividade: {
    enunciado: string
    obrigatoria: boolean
    mensagemConclusao: string | null
    perguntas: PerguntaAtividadeParticipante[]
  }
  requisitos: {
    diagnosticoRealizado: boolean
    unidadesConcluidas: boolean
  }
  liberada: boolean
  concluida: boolean
}

export interface AvaliacaoEstado {
  notaMinimaAprovacao: number
  maxTentativas: number
  tentativasRealizadas: number
  tentativasRestantes: number
  melhorNota: number | null
  aprovado: boolean
  podeTentar: boolean
  requisitos: { diagnosticoRealizado: boolean; conteudoConcluido: boolean }
  liberada: boolean
  encerrada?: boolean
  podeEncerrar?: boolean
  tentativaEmAndamento?: { pausada: boolean } | null
  questoes: Questao[]
}

export interface ResultadoAvaliacao {
  numeroTentativa: number
  nota: number
  acertos: number
  totalQuestoes: number
  aprovadoNestaTentativa: boolean
  melhorNota: number | null
  aprovadoNoModulo: boolean
  tentativasRestantes: number
}

export interface CertificadoLinha {
  codigoValidacao: string
  tipo: 'APROVACAO' | 'PARTICIPACAO'
  dataEmissao: string
  micromodulo: { id: string; titulo: string }
}

export interface CertificadoDetalhe extends Omit<CertificadoLinha, 'micromodulo'> {
  participante: { nomeCompleto: string; cpf: string } | null
  micromodulo: { id: string; titulo: string; cargaHorariaMinutos: number | null }
  urlValidacao: string
  qrCode: string
}

export interface ValidacaoCertificado {
  valido: boolean
  nomeParticipante: string
  micromodulo: string
  cargaHorariaMinutos: number | null
  tipo: 'APROVACAO' | 'PARTICIPACAO'
  dataEmissao: string
  codigoValidacao: string
}