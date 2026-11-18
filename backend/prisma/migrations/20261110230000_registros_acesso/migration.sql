-- CreateTable
CREATE TABLE "registros_acesso" (
    "id" UUID NOT NULL,
    "usuario_id" UUID,
    "usuario_alvo_id" UUID,
    "acao" VARCHAR(50) NOT NULL,
    "detalhe" TEXT,
    "registrado_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_acesso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "registros_acesso_registrado_em_idx" ON "registros_acesso"("registrado_em");

-- AddForeignKey
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_usuario_alvo_id_fkey" FOREIGN KEY ("usuario_alvo_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Domínio das ações auditadas (seção 2.3).
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_acao_check"
    CHECK ("acao" IN ('EXPORTACAO_DADOS', 'ALTERACAO_PERFIL', 'ALTERACAO_SITUACAO', 'CONVITE_USUARIO'));
