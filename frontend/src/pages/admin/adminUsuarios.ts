import type { Perfil, UsuarioAdministrativo } from '../../lib/types'

export const PERFIS: Record<Perfil, string> = {
  PARTICIPANTE: 'Participante',
  AUTOR: 'Autor',
  ADMINISTRADOR: 'Administrador',
}

// O convite não precisa de conta existente; as alterações sempre identificam uma.
export type AcaoUsuario = { tipo: 'convite' } | {
  tipo: 'perfil' | 'situacao'
  usuario: UsuarioAdministrativo
}
