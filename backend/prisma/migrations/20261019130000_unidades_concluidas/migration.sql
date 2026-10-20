-- CreateTable
CREATE TABLE "unidades_concluidas" (
    "identidade_longitudinal_id" UUID NOT NULL,
    "unidade_conteudo_id" UUID NOT NULL,
    "concluida_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unidades_concluidas_pkey" PRIMARY KEY ("identidade_longitudinal_id","unidade_conteudo_id")
);

-- AddForeignKey
ALTER TABLE "unidades_concluidas" ADD CONSTRAINT "unidades_concluidas_identidade_longitudinal_id_fkey" FOREIGN KEY ("identidade_longitudinal_id") REFERENCES "identidades_longitudinais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidades_concluidas" ADD CONSTRAINT "unidades_concluidas_unidade_conteudo_id_fkey" FOREIGN KEY ("unidade_conteudo_id") REFERENCES "unidades_conteudo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
