import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Erro } from '../../components/Feedback'
import { api } from '../../lib/api'
import type { ConviteUsuarioResposta, Perfil, UsuarioAdministrativo } from '../../lib/types'
import { PERFIS, type AcaoUsuario } from './adminUsuarios'

export default function AdminUserAction({ acao, enviando, aoEnviar, aoConcluir, aoCancelar }: {
  acao: AcaoUsuario
  enviando: boolean
  aoEnviar: (valor: boolean) => void
  aoConcluir: (mensagem: string) => void
  aoCancelar: () => void
}) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [perfil, setPerfil] = useState<Perfil>(acao.tipo === 'perfil' ? acao.usuario.perfilAcesso : 'AUTOR')
  const [erro, setErro] = useState<unknown>(null)
  const [convite, setConvite] = useState<ConviteUsuarioResposta | null>(null)
  // A trava síncrona cobre também submissões antes do próximo render.
  const emCurso = useRef(false)
  const tituloRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    tituloRef.current?.focus()
  }, [])

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (emCurso.current || convite) return
    emCurso.current = true
    aoEnviar(true)
    setErro(null)
    try {
      if (acao.tipo === 'convite') {
        const resposta = await api<ConviteUsuarioResposta>('/admin/usuarios/convites', {
          method: 'POST',
          body: { nomeCompleto: nome.trim(), email: email.trim(), perfilAcesso: 'AUTOR' },
        })
        setConvite(resposta)
        aoConcluir('Conta de autor criada.')
      } else {
        const perfilAlterado = acao.tipo === 'perfil'
        await api<UsuarioAdministrativo>(`/admin/usuarios/${acao.usuario.id}/${perfilAlterado ? 'perfil' : 'situacao'}`, {
          method: 'PATCH',
          body: perfilAlterado ? { perfilAcesso: perfil } : { ativo: !acao.usuario.ativo },
        })
        aoConcluir(perfilAlterado ? 'Perfil atualizado.' : acao.usuario.ativo ? 'Acesso revogado.' : 'Conta reativada.')
        aoCancelar()
      }
    } catch (error) {
      setErro(error)
    } finally {
      emCurso.current = false
      aoEnviar(false)
    }
  }

  const titulo = acao.tipo === 'convite' ? 'Convidar autor'
    : acao.tipo === 'perfil' ? 'Alterar perfil de acesso'
      : acao.usuario.ativo ? 'Revogar acesso' : 'Reativar conta'

  return (
    <form className="card editor-card" onSubmit={confirmar} aria-labelledby="acao-usuario-titulo" aria-busy={enviando}>
      <h2 id="acao-usuario-titulo" ref={tituloRef} tabIndex={-1} style={{ fontSize: '1.6rem' }}>{titulo}</h2>
      {convite ? (
        <div className="info-card" role="status">
          <p>Conta de autor criada para {convite.usuario.nomeCompleto} ({convite.usuario.email}).</p>
          <p>{convite.emailEnviado
            ? 'O convite foi enviado por e-mail. O autor definirá a própria senha pelo link, válido por 7 dias e de uso único.'
            : 'O e-mail de convite não foi enviado. A conta já existe; não envie outro cadastro. O autor pode solicitar um novo link em “Esqueci minha senha” quando o envio de e-mail estiver disponível.'}</p>
          {import.meta.env.DEV && convite.token && (
            <p>Link local de desenvolvimento, válido por 7 dias e de uso único:{' '}
              <Link className="text-link" to={`/redefinir-senha?token=${encodeURIComponent(convite.token)}`}>
                Definir senha do autor
              </Link>
            </p>
          )}
        </div>
      ) : (
        <>
          {acao.tipo === 'convite' ? (
            <>
              <p>O autor receberá um convite para definir a própria senha. O link vale 7 dias e só pode ser usado uma vez.</p>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="convite-nome">Nome completo</label>
                  <input id="convite-nome" required maxLength={150} value={nome} disabled={enviando}
                    onChange={(e) => setNome(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="convite-email">E-mail</label>
                  <input id="convite-email" type="email" required maxLength={100} value={email} disabled={enviando}
                    onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
            </>
          ) : (
            <>
              <p><strong>{acao.usuario.nomeCompleto}</strong> — {acao.usuario.email}</p>
              {acao.tipo === 'perfil' ? (
                <>
                  <div className="field">
                    <label htmlFor="usuario-novo-perfil">Novo perfil de acesso</label>
                    <select id="usuario-novo-perfil" value={perfil} disabled={enviando}
                      onChange={(e) => setPerfil(e.target.value as Perfil)}>
                      {Object.entries(PERFIS).map(([valor, rotulo]) => (
                        <option key={valor} value={valor} disabled={valor === 'PARTICIPANTE' && acao.usuario.categoriaParticipante === null}>
                          {rotulo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p>Confirme a mudança de {PERFIS[acao.usuario.perfilAcesso]} para {PERFIS[perfil]}.
                    {perfil === 'ADMINISTRADOR' && ' Este perfil permite gerenciar contas e acessar dados de pesquisa.'}</p>
                  {acao.usuario.categoriaParticipante === null && <p className="form-note">Esta conta não possui os dados necessários para receber o perfil Participante.</p>}
                </>
              ) : (
                <p>{acao.usuario.ativo
                  ? 'Confirma a revogação do acesso? As sessões serão encerradas e links pendentes de definição de senha serão invalidados. A conta e a autoria dos conteúdos serão preservadas.'
                  : 'Confirma a reativação? A conta poderá entrar novamente com seu perfil atual. Links de senha invalidados não serão restaurados.'}</p>
              )}
              <p className="form-note">O sistema deve manter pelo menos um administrador ativo. A API verifica essa restrição antes de concluir a alteração.</p>
            </>
          )}
          <Erro erro={erro} />
        </>
      )}
      <div className="button-row" style={{ marginTop: '1rem' }}>
        {!convite && <button className="btn btn-primary" type="submit"
          disabled={enviando || (acao.tipo === 'perfil' && perfil === acao.usuario.perfilAcesso) || (acao.tipo === 'convite' && !nome.trim())}>
          {enviando ? 'Enviando…' : acao.tipo === 'convite' ? 'Enviar convite' : 'Confirmar alteração'}
        </button>}
        <button className="btn btn-secondary" type="button" disabled={enviando} onClick={aoCancelar}>
          {convite ? 'Fechar' : 'Cancelar'}
        </button>
      </div>
    </form>
  )
}
