import { Link, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import DashboardPage from './pages/DashboardPage'
import DiagnosticPage from './pages/DiagnosticPage'
import ModulePage from './pages/ModulePage'
import AssessmentPage from './pages/AssessmentPage'
import ResultPage from './pages/ResultPage'
import CertificatesPage from './pages/CertificatesPage'
import ValidatePage from './pages/ValidatePage'
import ProfilePage from './pages/ProfilePage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminModulePage from './pages/admin/AdminModulePage'
import AdminFormacoesPage from './pages/admin/AdminFormacoesPage'
import AdminDataPage from './pages/admin/AdminDataPage'
import AdminUsersPage from './pages/admin/AdminUsersPage'

function PaginaNaoEncontrada() {
  return (
    <section className="page-shell">
      <div className="card" style={{ maxWidth: '34rem', margin: '2rem auto', textAlign: 'center' }}>
        <span className="eyebrow">Erro 404</span>
        <h1>Página não encontrada</h1>
        <p>O endereço acessado não existe ou foi movido.</p>
        <div className="button-row" style={{ justifyContent: 'center', marginTop: '1.25rem' }}>
          <Link className="btn btn-primary" to="/painel">
            Ir para minha formação
          </Link>
          <Link className="btn btn-secondary" to="/">
            Voltar ao início
          </Link>
        </div>
      </div>
    </section>
  )
}

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Públicas */}
        <Route path="/" element={<HomePage />} />
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
        {/* O back manda este link no e-mail de recuperação */}
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/validar-certificado" element={<ValidatePage />} />
        {/* O QR code do certificado aponta para esta URL */}
        <Route path="/certificados/validar/:codigo" element={<ValidatePage />} />

        {/* Participante logado */}
        <Route element={<RequireAuth />}>
          <Route path="/painel" element={<DashboardPage />} />
          <Route path="/modulo/:id" element={<ModulePage />} />
          <Route path="/modulo/:id/diagnostico" element={<DiagnosticPage />} />
          <Route path="/modulo/:id/avaliacao" element={<AssessmentPage />} />
          <Route path="/modulo/:id/resultado" element={<ResultPage />} />
          <Route path="/certificados" element={<CertificatesPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
        </Route>

        {/* Autor ou administrador */}
        <Route element={<RequireAuth perfis={['AUTOR', 'ADMINISTRADOR']} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/modulo" element={<AdminModulePage />} />
          <Route path="/admin/modulo/:id" element={<AdminModulePage />} />
          <Route path="/admin/formacoes" element={<AdminFormacoesPage />} />
          <Route path="/admin/formacoes/:id" element={<AdminFormacoesPage />} />
        </Route>
        {/* Exportação: só administrador (regra do back) */}
        <Route element={<RequireAuth perfis={['ADMINISTRADOR']} />}>
          <Route path="/admin/dados" element={<AdminDataPage />} />
          <Route path="/admin/usuarios" element={<AdminUsersPage />} />
        </Route>

        {/* Rota curinga para evitar tela em branco em URLs inválidas */}
        <Route path="*" element={<PaginaNaoEncontrada />} />
      </Route>
    </Routes>
  )
}

export default App