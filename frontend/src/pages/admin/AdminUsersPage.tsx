import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/toast-context'
import { Carregando, Erro } from '../../components/Feedback'
import { api } from '../../lib/api'
import type { UsuariosAdministrativosResposta } from '../../lib/types'
import { useLoad } from '../../lib/useLoad'
import AdminShell from './AdminShell'
import AdminUserAction from './AdminUserAction'
import { PERFIS, type AcaoUsuario } from './adminUsuarios'

// A chave por consulta remonta os resultados. A limpeza do useLoad ignora
// respostas da consulta anterior, inclusive quando chegam fora de ordem.
function ResultadosUsuarios({ consulta, mudarPagina, abrirAcao, desabilitado }: {
  consulta: string
  mudarPagina: (pagina: number) => void
  abrirAcao: (acao: AcaoUsuario) => void
  desabilitado: boolean
}) {
  const { usuario: usuarioAtual } = useAuth()
  const { data, error, loading, reload } = useLoad(
    () => api<UsuariosAdministrativosResposta>(`/admin/usuarios?${consulta}`),
    [consulta],
  )

  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / data.porPagina)) : 1
  useEffect(() => {
    if (!loading && data && data.pagina > totalPaginas) mudarPagina(totalPaginas)
  }, [data, loading, totalPaginas, mudarPagina])

  if (loading) return <Carregando texto="Carregando usuários…" />
  if (error) return (
    <>
      <Erro erro={error} />
      <button className="btn btn-secondary" type="button" onClick={reload}>Tentar novamente</button>
    </>
  )
  if (!data) return null

  if (data.pagina > totalPaginas) return <Carregando texto="Ajustando a página de usuários…" />
  return (
    <>
      <p role="status">{data.total} {data.total === 1 ? 'usuário encontrado' : 'usuários encontrados'}.</p>
      {data.itens.length === 0 ? (
        <div className="info-card"><p>Nenhum usuário corresponde aos filtros selecionados. Revise a busca, o perfil ou a situação da conta.</p></div>
      ) : (
        <div className="table-card table-scroll">
          <table aria-label="Usuários cadastrados">
            <thead>
              <tr>
                <th scope="col">Nome</th><th scope="col">E-mail</th>
                <th scope="col">Perfil de acesso</th><th scope="col">Situação da conta</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {data.itens.map((usuario) => (
                <tr key={usuario.id}>
                  <td><strong>{usuario.nomeCompleto}</strong></td>
                  <td>{usuario.email}</td>
                  <td>{PERFIS[usuario.perfilAcesso]}</td>
                  <td>{usuario.ativo ? 'Ativa' : 'Bloqueada'}</td>
                  <td>
                    {usuario.id === usuarioAtual?.id ? <span>Sua conta: perfil e situação não podem ser alterados aqui.</span> : (
                      <div className="button-row">
                        <button className="btn btn-secondary btn-small" type="button" disabled={desabilitado}
                          aria-label={`Alterar perfil de ${usuario.nomeCompleto}`}
                          onClick={() => abrirAcao({ tipo: 'perfil', usuario })}>Alterar perfil</button>
                        <button className="btn btn-secondary btn-small" type="button" disabled={desabilitado}
                          aria-label={`${usuario.ativo ? 'Revogar acesso de' : 'Reativar conta de'} ${usuario.nomeCompleto}`}
                          onClick={() => abrirAcao({ tipo: 'situacao', usuario })}>{usuario.ativo ? 'Revogar acesso' : 'Reativar conta'}</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="admin-toolbar" aria-label="Paginação dos usuários" style={{ marginTop: '1.5rem' }}>
        <button className="btn btn-secondary" type="button" disabled={desabilitado || data.pagina <= 1}
          onClick={() => mudarPagina(data.pagina - 1)}>Anterior</button>
        <span>Página {data.pagina} de {totalPaginas}</span>
        <button className="btn btn-secondary" type="button" disabled={desabilitado || data.pagina >= totalPaginas}
          onClick={() => mudarPagina(data.pagina + 1)}>Próxima</button>
      </nav>
    </>
  )
}

export default function AdminUsersPage() {
  const toast = useToast()
  const [filtros, setFiltros] = useState({ busca: '', perfil: '', ativo: '', pagina: 1 })
  const [acao, setAcao] = useState<AcaoUsuario | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [versao, setVersao] = useState(0)
  const mudarPagina = useCallback((pagina: number) => {
    setFiltros((anteriores) => ({ ...anteriores, pagina }))
  }, [])

  function concluirAcao(mensagem: string) {
    toast(mensagem)
    setVersao((anterior) => anterior + 1)
  }

  function mudarFiltro(campo: 'busca' | 'perfil' | 'ativo', valor: string) {
    // Uma única atualização evita consultar a página antiga com o filtro novo.
    setFiltros((anteriores) => ({ ...anteriores, [campo]: valor, pagina: 1 }))
  }

  const query = new URLSearchParams({ pagina: String(filtros.pagina), porPagina: '20' })
  if (filtros.busca.trim()) query.set('busca', filtros.busca.trim())
  if (filtros.perfil) query.set('perfil', filtros.perfil)
  if (filtros.ativo) query.set('ativo', filtros.ativo)
  const consulta = query.toString()

  return (
    <AdminShell>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Gestão do sistema</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>Usuários</h1>
          <p>Gerencie contas, perfis de acesso e convites de autores.</p>
        </div>
        <button className="btn btn-primary" type="button" disabled={acao !== null || enviando}
          onClick={() => setAcao({ tipo: 'convite' })}>Convidar autor</button>
      </div>
      {acao && <AdminUserAction acao={acao} enviando={enviando} aoEnviar={setEnviando}
        aoConcluir={concluirAcao} aoCancelar={() => setAcao(null)} />}
      <div className="card editor-card">
        <h2 style={{ fontSize: '1.6rem' }}>Filtros de usuários</h2>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="usuarios-busca">Buscar por nome ou e-mail</label>
            <input id="usuarios-busca" type="search" maxLength={100} value={filtros.busca} disabled={enviando}
              onChange={(e) => mudarFiltro('busca', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="usuarios-perfil">Perfil de acesso</label>
            <select id="usuarios-perfil" value={filtros.perfil} disabled={enviando} onChange={(e) => mudarFiltro('perfil', e.target.value)}>
              <option value="">Todos os perfis</option>
              {Object.entries(PERFIS).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="usuarios-situacao">Situação da conta</label>
            <select id="usuarios-situacao" value={filtros.ativo} disabled={enviando} onChange={(e) => mudarFiltro('ativo', e.target.value)}>
              <option value="">Todas as situações</option>
              <option value="true">Ativa</option>
              <option value="false">Bloqueada</option>
            </select>
          </div>
        </div>
      </div>
      <ResultadosUsuarios key={`${consulta}:${versao}`} consulta={consulta} mudarPagina={mudarPagina}
        abrirAcao={setAcao} desabilitado={acao !== null || enviando} />
    </AdminShell>
  )
}
