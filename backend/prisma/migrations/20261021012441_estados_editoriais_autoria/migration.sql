-- AlterTable
ALTER TABLE "formacoes" ADD COLUMN     "status" VARCHAR(50) NOT NULL DEFAULT 'RASCUNHO';

-- AlterTable
ALTER TABLE "micromodulos" ADD COLUMN     "status" VARCHAR(50) NOT NULL DEFAULT 'RASCUNHO';

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "ativo" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "autores_micromodulo" (
    "usuario_id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "atribuido_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "autores_micromodulo_pkey" PRIMARY KEY ("usuario_id","micromodulo_id")
);

-- CreateTable
CREATE TABLE "historico_editorial" (
    "id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "usuario_id" UUID,
    "acao" VARCHAR(50) NOT NULL,
    "estado_anterior" VARCHAR(50),
    "estado_novo" VARCHAR(50),
    "detalhe" TEXT,
    "registrado_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_editorial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "autores_micromodulo_micromodulo_id_idx" ON "autores_micromodulo"("micromodulo_id");

-- CreateIndex
CREATE INDEX "historico_editorial_micromodulo_id_registrado_em_idx" ON "historico_editorial"("micromodulo_id", "registrado_em");

-- AddForeignKey
ALTER TABLE "autores_micromodulo" ADD CONSTRAINT "autores_micromodulo_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "autores_micromodulo" ADD CONSTRAINT "autores_micromodulo_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_editorial" ADD CONSTRAINT "historico_editorial_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_editorial" ADD CONSTRAINT "historico_editorial_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Conteúdo criado antes dos estados editoriais já estava visível aos
-- participantes: continua publicado. O que for criado daqui em diante
-- nasce como rascunho (DEFAULT 'RASCUNHO').
UPDATE "formacoes" SET "status" = 'PUBLICADO';
UPDATE "micromodulos" SET "status" = 'PUBLICADO';

-- Domínios de valores
ALTER TABLE "formacoes" ADD CONSTRAINT "ck_formacoes_status"
    CHECK ("status" IN ('RASCUNHO', 'EM_REVISAO', 'PUBLICADO'));

ALTER TABLE "micromodulos" ADD CONSTRAINT "ck_micromodulos_status"
    CHECK ("status" IN ('RASCUNHO', 'EM_REVISAO', 'PUBLICADO'));

ALTER TABLE "historico_editorial" ADD CONSTRAINT "ck_historico_editorial_acao"
    CHECK ("acao" IN ('CRIACAO', 'EDICAO', 'MUDANCA_ESTADO', 'AUTORIA'));

ALTER TABLE "historico_editorial" ADD CONSTRAINT "ck_historico_editorial_estados"
    CHECK (
        ("estado_anterior" IS NULL OR "estado_anterior" IN ('RASCUNHO', 'EM_REVISAO', 'PUBLICADO'))
        AND ("estado_novo" IS NULL OR "estado_novo" IN ('RASCUNHO', 'EM_REVISAO', 'PUBLICADO'))
    );
