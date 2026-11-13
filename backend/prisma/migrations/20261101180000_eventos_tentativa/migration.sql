-- CreateTable
CREATE TABLE "eventos_tentativa" (
    "id" UUID NOT NULL,
    "tentativa_id" UUID NOT NULL,
    "tipo" VARCHAR(50) NOT NULL,
    "data_hora" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventos_tentativa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_tentativa_tentativa_id_data_hora_idx" ON "eventos_tentativa"("tentativa_id", "data_hora");

-- AddForeignKey
ALTER TABLE "eventos_tentativa" ADD CONSTRAINT "eventos_tentativa_tentativa_id_fkey" FOREIGN KEY ("tentativa_id") REFERENCES "tentativas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Domínio dos eventos previstos no RF18.
ALTER TABLE "eventos_tentativa" ADD CONSTRAINT "eventos_tentativa_tipo_check"
    CHECK ("tipo" IN ('INICIO', 'PAUSA', 'RETOMADA', 'CONCLUSAO'));

-- Tentativas já concluídas só têm o horário de conclusão; o início não foi registrado.
INSERT INTO "eventos_tentativa" ("id", "tentativa_id", "tipo", "data_hora")
SELECT gen_random_uuid(), "id", 'CONCLUSAO', "data_realizacao"
FROM "tentativas"
WHERE "status" = 'CONCLUIDA' AND "data_realizacao" IS NOT NULL;
