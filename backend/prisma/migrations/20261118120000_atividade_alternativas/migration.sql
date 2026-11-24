-- RF15 — a atividade prática deixa de ser de texto livre e passa a ser de escolha
-- única, com gabarito e um feedback por alternativa. Ela pode ter mais de uma
-- pergunta: o enunciado da atividade descreve a situação e cada pergunta trata
-- de um ponto dela.

-- A atividade ganha o texto de fechamento, mostrado depois de todas as perguntas.
ALTER TABLE "atividades" ADD COLUMN "mensagem_conclusao" TEXT;

-- CreateTable
CREATE TABLE "perguntas_atividade" (
    "id" UUID NOT NULL,
    "atividade_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "enunciado" TEXT NOT NULL,

    CONSTRAINT "perguntas_atividade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "perguntas_atividade_atividade_id_ordem_key" ON "perguntas_atividade"("atividade_id", "ordem");

-- AddForeignKey
ALTER TABLE "perguntas_atividade" ADD CONSTRAINT "perguntas_atividade_atividade_id_fkey" FOREIGN KEY ("atividade_id") REFERENCES "atividades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Cada posição é maior que zero, como nas unidades de conteúdo.
ALTER TABLE "perguntas_atividade" ADD CONSTRAINT "perguntas_atividade_ordem_check" CHECK ("ordem" > 0);

-- CreateTable
CREATE TABLE "alternativas_atividade" (
    "id" UUID NOT NULL,
    "pergunta_id" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "is_correta" BOOLEAN NOT NULL,
    "feedback" TEXT NOT NULL,

    CONSTRAINT "alternativas_atividade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alternativas_atividade_pergunta_id_idx" ON "alternativas_atividade"("pergunta_id");

-- AddForeignKey
ALTER TABLE "alternativas_atividade" ADD CONSTRAINT "alternativas_atividade_pergunta_id_fkey" FOREIGN KEY ("pergunta_id") REFERENCES "perguntas_atividade"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A resposta passa a ser por pergunta, e não mais por atividade. As respostas
-- antigas são de desenvolvimento, em texto livre, e não têm pergunta nem
-- alternativa para apontar: saem junto com a coluna de texto.
DELETE FROM "respostas_atividades";

-- Soltar a coluna leva junto a chave estrangeira e o índice único antigos.
ALTER TABLE "respostas_atividades" DROP COLUMN "resposta_texto";
ALTER TABLE "respostas_atividades" DROP COLUMN "atividade_id";
ALTER TABLE "respostas_atividades" ADD COLUMN "pergunta_id" UUID NOT NULL;
ALTER TABLE "respostas_atividades" ADD COLUMN "alternativa_id" UUID NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "respostas_atividades_pergunta_id_identidade_longitudinal_id_key" ON "respostas_atividades"("pergunta_id", "identidade_longitudinal_id");

-- AddForeignKey
ALTER TABLE "respostas_atividades" ADD CONSTRAINT "respostas_atividades_pergunta_id_fkey" FOREIGN KEY ("pergunta_id") REFERENCES "perguntas_atividade"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "respostas_atividades" ADD CONSTRAINT "respostas_atividades_alternativa_id_fkey" FOREIGN KEY ("alternativa_id") REFERENCES "alternativas_atividade"("id") ON DELETE CASCADE ON UPDATE CASCADE;
