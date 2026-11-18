import { Router } from 'express'
import { healthRoutes } from './health.routes.js'
import { adminUsuarioRoutes } from './adminUsuario.routes.js'
import { adminCertificadoRoutes } from './adminCertificado.routes.js'
import { questaoRoutes } from './questao.routes.js'
import { unidadeConteudoRoutes } from './unidadeConteudo.routes.js'
import { micromoduloRoutes } from './micromodulo.routes.js'
import { resultadoRoutes } from './resultado.routes.js'
import { formacaoRoutes } from './formacao.routes.js'
import { exportacaoRoutes } from './exportacao.routes.js'
import { auditoriaRoutes, painelRoutes } from './painel.routes.js'
import { authRoutes } from './auth.routes.js'
import { meRoutes } from './me.routes.js'
import { diagnosticoRoutes } from './diagnostico.routes.js'
import { avaliacaoFinalRoutes } from './avaliacaoFinal.routes.js'
import { atividadeRoutes } from './atividade.routes.js'
import { certificadoRoutes } from './certificado.routes.js'
import { validacaoCertificadoRoutes } from './validacaoCertificado.routes.js'

export const routes = Router()

routes.use('/health', healthRoutes)

// Rotas de negócio ficam sob /api/v1
export const apiV1 = Router()
routes.use('/api/v1', apiV1)

apiV1.use('/admin/usuarios', adminUsuarioRoutes)
apiV1.use('/admin/certificados', adminCertificadoRoutes)
apiV1.use('/micromodulos/:micromoduloId/questoes', questaoRoutes)
apiV1.use('/micromodulos/:micromoduloId/unidades', unidadeConteudoRoutes)
apiV1.use('/micromodulos/:micromoduloId/diagnostico', diagnosticoRoutes)
apiV1.use('/micromodulos/:micromoduloId/avaliacao', avaliacaoFinalRoutes)
apiV1.use('/micromodulos/:micromoduloId/atividade', atividadeRoutes)
apiV1.use('/micromodulos/:micromoduloId/certificado', certificadoRoutes)
apiV1.use('/micromodulos/:micromoduloId/resultado', resultadoRoutes)
apiV1.use('/micromodulos', micromoduloRoutes)
apiV1.use('/formacoes', formacaoRoutes)
apiV1.use('/admin/exportacoes', exportacaoRoutes)
apiV1.use('/admin/painel', painelRoutes)
apiV1.use('/admin/auditoria', auditoriaRoutes)
apiV1.use('/certificados', validacaoCertificadoRoutes)

apiV1.use('/auth', authRoutes)
apiV1.use('/me', meRoutes)
