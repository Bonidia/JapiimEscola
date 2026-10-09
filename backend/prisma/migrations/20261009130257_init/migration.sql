-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nome_completo" VARCHAR(150) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "senha_hash" VARCHAR(255) NOT NULL,
    "perfil_acesso" VARCHAR(50) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participantes" (
    "usuario_id" UUID NOT NULL,
    "cpf" VARCHAR(11) NOT NULL,
    "categoria" VARCHAR(50) NOT NULL,
    "estado" VARCHAR(100) NOT NULL,
    "municipio" VARCHAR(150) NOT NULL,
    "telefone" VARCHAR(30),
    "consentimento_privacidade" BOOLEAN NOT NULL DEFAULT false,
    "orientacao_primeiro_acesso_concluida" BOOLEAN NOT NULL DEFAULT false,
    "instituicao" VARCHAR(150),
    "rede_ensino" VARCHAR(100),
    "nivel_atuacao" VARCHAR(100),
    "nivel_ensino" VARCHAR(100),
    "tempo_experiencia" VARCHAR(100),
    "perfil_comunidade" VARCHAR(150),
    "contexto_livre" TEXT,

    CONSTRAINT "participantes_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "identidades_longitudinais" (
    "id" UUID NOT NULL,
    "participante_usuario_id" UUID NOT NULL,
    "identificador_pseudonimo" VARCHAR(100) NOT NULL,

    CONSTRAINT "identidades_longitudinais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formacoes" (
    "id" UUID NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "descricao" TEXT,

    CONSTRAINT "formacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formacao_micromodulos" (
    "id" UUID NOT NULL,
    "formacao_id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "formacao_micromodulos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "micromodulos" (
    "id" UUID NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "duracao_estimada_minutos" INTEGER,

    CONSTRAINT "micromodulos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unidades_conteudo" (
    "id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "tipo_conteudo" VARCHAR(50) NOT NULL,
    "ordem" INTEGER NOT NULL,
    "conteudo_texto" TEXT,
    "url_midia" VARCHAR(255),

    CONSTRAINT "unidades_conteudo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progresso_usuario" (
    "id" UUID NOT NULL,
    "identidade_longitudinal_id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "percentual_progresso" INTEGER NOT NULL DEFAULT 0,
    "unidade_retomada_id" UUID,
    "concluido" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "progresso_usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atividades" (
    "id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "obrigatoria" BOOLEAN NOT NULL DEFAULT true,
    "enunciado" TEXT NOT NULL,

    CONSTRAINT "atividades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respostas_atividades" (
    "id" UUID NOT NULL,
    "identidade_longitudinal_id" UUID NOT NULL,
    "atividade_id" UUID NOT NULL,
    "resposta_texto" TEXT,
    "feedback_gerado" TEXT,
    "data_resposta" TIMESTAMP(6),

    CONSTRAINT "respostas_atividades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacoes" (
    "id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "tipo" VARCHAR(50) NOT NULL,

    CONSTRAINT "avaliacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questoes" (
    "id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "enunciado" TEXT NOT NULL,

    CONSTRAINT "questoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alternativas" (
    "id" UUID NOT NULL,
    "questao_id" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "is_correta" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "alternativas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tentativas" (
    "id" UUID NOT NULL,
    "identidade_longitudinal_id" UUID NOT NULL,
    "avaliacao_id" UUID NOT NULL,
    "numero_tentativa" INTEGER NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "nota" DECIMAL(5,2),
    "data_realizacao" TIMESTAMP(6),

    CONSTRAINT "tentativas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respostas" (
    "id" UUID NOT NULL,
    "tentativa_id" UUID NOT NULL,
    "questao_id" UUID NOT NULL,
    "alternativa_id" UUID NOT NULL,

    CONSTRAINT "respostas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificados" (
    "id" UUID NOT NULL,
    "participante_usuario_id" UUID NOT NULL,
    "micromodulo_id" UUID NOT NULL,
    "tipo" VARCHAR(50) NOT NULL,
    "codigo_validacao" VARCHAR(100) NOT NULL,
    "data_emissao" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "certificados_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "participantes_cpf_key" ON "participantes"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "identidades_longitudinais_participante_usuario_id_key" ON "identidades_longitudinais"("participante_usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "identidades_longitudinais_identificador_pseudonimo_key" ON "identidades_longitudinais"("identificador_pseudonimo");

-- CreateIndex
CREATE UNIQUE INDEX "formacao_micromodulos_formacao_id_micromodulo_id_key" ON "formacao_micromodulos"("formacao_id", "micromodulo_id");

-- CreateIndex
CREATE UNIQUE INDEX "formacao_micromodulos_formacao_id_ordem_key" ON "formacao_micromodulos"("formacao_id", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "unidades_conteudo_micromodulo_id_ordem_key" ON "unidades_conteudo"("micromodulo_id", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "progresso_usuario_identidade_longitudinal_id_micromodulo_id_key" ON "progresso_usuario"("identidade_longitudinal_id", "micromodulo_id");

-- CreateIndex
CREATE UNIQUE INDEX "atividades_micromodulo_id_key" ON "atividades"("micromodulo_id");

-- CreateIndex
CREATE UNIQUE INDEX "respostas_atividades_atividade_id_identidade_longitudinal_i_key" ON "respostas_atividades"("atividade_id", "identidade_longitudinal_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_micromodulo_id_tipo_key" ON "avaliacoes"("micromodulo_id", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "alternativas_id_questao_id_key" ON "alternativas"("id", "questao_id");

-- CreateIndex
CREATE UNIQUE INDEX "tentativas_identidade_longitudinal_id_avaliacao_id_numero_t_key" ON "tentativas"("identidade_longitudinal_id", "avaliacao_id", "numero_tentativa");

-- CreateIndex
CREATE UNIQUE INDEX "respostas_tentativa_id_questao_id_key" ON "respostas"("tentativa_id", "questao_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificados_codigo_validacao_key" ON "certificados"("codigo_validacao");

-- CreateIndex
CREATE UNIQUE INDEX "certificados_participante_usuario_id_micromodulo_id_key" ON "certificados"("participante_usuario_id", "micromodulo_id");

-- AddForeignKey
ALTER TABLE "participantes" ADD CONSTRAINT "participantes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identidades_longitudinais" ADD CONSTRAINT "identidades_longitudinais_participante_usuario_id_fkey" FOREIGN KEY ("participante_usuario_id") REFERENCES "participantes"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formacao_micromodulos" ADD CONSTRAINT "formacao_micromodulos_formacao_id_fkey" FOREIGN KEY ("formacao_id") REFERENCES "formacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formacao_micromodulos" ADD CONSTRAINT "formacao_micromodulos_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidades_conteudo" ADD CONSTRAINT "unidades_conteudo_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progresso_usuario" ADD CONSTRAINT "progresso_usuario_identidade_longitudinal_id_fkey" FOREIGN KEY ("identidade_longitudinal_id") REFERENCES "identidades_longitudinais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progresso_usuario" ADD CONSTRAINT "progresso_usuario_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progresso_usuario" ADD CONSTRAINT "progresso_usuario_unidade_retomada_id_fkey" FOREIGN KEY ("unidade_retomada_id") REFERENCES "unidades_conteudo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atividades" ADD CONSTRAINT "atividades_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas_atividades" ADD CONSTRAINT "respostas_atividades_identidade_longitudinal_id_fkey" FOREIGN KEY ("identidade_longitudinal_id") REFERENCES "identidades_longitudinais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas_atividades" ADD CONSTRAINT "respostas_atividades_atividade_id_fkey" FOREIGN KEY ("atividade_id") REFERENCES "atividades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternativas" ADD CONSTRAINT "alternativas_questao_id_fkey" FOREIGN KEY ("questao_id") REFERENCES "questoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tentativas" ADD CONSTRAINT "tentativas_identidade_longitudinal_id_fkey" FOREIGN KEY ("identidade_longitudinal_id") REFERENCES "identidades_longitudinais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tentativas" ADD CONSTRAINT "tentativas_avaliacao_id_fkey" FOREIGN KEY ("avaliacao_id") REFERENCES "avaliacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_tentativa_id_fkey" FOREIGN KEY ("tentativa_id") REFERENCES "tentativas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_questao_id_fkey" FOREIGN KEY ("questao_id") REFERENCES "questoes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas" ADD CONSTRAINT "respostas_alternativa_id_questao_id_fkey" FOREIGN KEY ("alternativa_id", "questao_id") REFERENCES "alternativas"("id", "questao_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificados" ADD CONSTRAINT "certificados_participante_usuario_id_fkey" FOREIGN KEY ("participante_usuario_id") REFERENCES "participantes"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificados" ADD CONSTRAINT "certificados_micromodulo_id_fkey" FOREIGN KEY ("micromodulo_id") REFERENCES "micromodulos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
