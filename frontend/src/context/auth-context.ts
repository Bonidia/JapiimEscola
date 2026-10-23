import { createContext } from 'react'
import type { Usuario } from '../lib/types'

export interface DadosCadastro {
  nomeCompleto: string
  email: string
  senha: string
  cpf: string
  categoria: 'EDUCADOR' | 'ESTUDANTE' | 'OUTRO'
  estado: string
  municipio: string
  telefone?: string
  consentimentoPrivacidade: true
  instituicao?: string
  redeEnsino?: string
  nivelAtuacao?: string
  nivelEnsino?: string
  tempoExperiencia?: string
  perfilComunidade?: string
  contextoLivre?: string
}

export interface AuthValue {
  usuario: Usuario | null
  carregando: boolean
  login: (email: string, senha: string) => Promise<void>
  cadastrar: (dados: DadosCadastro) => Promise<void>
  sair: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)
