-- AlterTable
ALTER TABLE "questoes" ADD COLUMN "unidade_conteudo_id" UUID;

-- CreateIndex
CREATE INDEX "questoes_unidade_conteudo_id_idx" ON "questoes"("unidade_conteudo_id");

-- AddForeignKey
ALTER TABLE "questoes" ADD CONSTRAINT "questoes_unidade_conteudo_id_fkey" FOREIGN KEY ("unidade_conteudo_id") REFERENCES "unidades_conteudo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
