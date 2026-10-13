-- Restrições de integridade descritas no dicionário de dados que o
-- Prisma não gera a partir do schema: domínios de valores (CHECK) e
-- regras entre tabelas (triggers).

-- ---------------------------------------------------------------------
-- Domínios de valores
-- ---------------------------------------------------------------------
ALTER TABLE "usuarios" ADD CONSTRAINT "ck_usuarios_perfil_acesso"
    CHECK ("perfil_acesso" IN ('PARTICIPANTE', 'AUTOR', 'ADMINISTRADOR'));

ALTER TABLE "participantes" ADD CONSTRAINT "ck_participantes_categoria"
    CHECK ("categoria" IN ('EDUCADOR', 'ESTUDANTE', 'OUTRO'));

ALTER TABLE "participantes" ADD CONSTRAINT "ck_participantes_cpf"
    CHECK ("cpf" ~ '^[0-9]{11}$');

ALTER TABLE "micromodulos" ADD CONSTRAINT "ck_micromodulos_duracao"
    CHECK ("duracao_estimada_minutos" IS NULL OR "duracao_estimada_minutos" > 0);

ALTER TABLE "formacao_micromodulos" ADD CONSTRAINT "ck_formacao_micromodulos_ordem"
    CHECK ("ordem" > 0);

ALTER TABLE "unidades_conteudo" ADD CONSTRAINT "ck_unidades_conteudo_tipo"
    CHECK ("tipo_conteudo" IN ('TEXTO', 'IMAGEM', 'SLIDE', 'VIDEO'));

ALTER TABLE "unidades_conteudo" ADD CONSTRAINT "ck_unidades_conteudo_ordem"
    CHECK ("ordem" > 0);

ALTER TABLE "progresso_usuario" ADD CONSTRAINT "ck_progresso_usuario_percentual"
    CHECK ("percentual_progresso" BETWEEN 0 AND 100);

ALTER TABLE "avaliacoes" ADD CONSTRAINT "ck_avaliacoes_tipo"
    CHECK ("tipo" IN ('DIAGNOSTICO', 'AVALIACAO_FINAL'));

ALTER TABLE "tentativas" ADD CONSTRAINT "ck_tentativas_status"
    CHECK ("status" IN ('EM_ANDAMENTO', 'CONCLUIDA'));

ALTER TABLE "tentativas" ADD CONSTRAINT "ck_tentativas_numero"
    CHECK ("numero_tentativa" BETWEEN 1 AND 3);

ALTER TABLE "tentativas" ADD CONSTRAINT "ck_tentativas_nota"
    CHECK ("nota" IS NULL OR "nota" BETWEEN 0 AND 100);

ALTER TABLE "certificados" ADD CONSTRAINT "ck_certificados_tipo"
    CHECK ("tipo" IN ('PARTICIPACAO', 'APROVACAO'));

-- ---------------------------------------------------------------------
-- Diagnóstico: apenas a tentativa 1.
-- Avaliação final: até 3 tentativas (garantido por ck_tentativas_numero).
-- ---------------------------------------------------------------------
CREATE FUNCTION "fn_valida_numero_tentativa"() RETURNS trigger AS $$
DECLARE
    v_tipo VARCHAR(50);
BEGIN
    SELECT "tipo" INTO v_tipo FROM "avaliacoes" WHERE "id" = NEW."avaliacao_id";

    IF v_tipo = 'DIAGNOSTICO' AND NEW."numero_tentativa" <> 1 THEN
        RAISE EXCEPTION 'O diagnóstico admite apenas a tentativa 1.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_tentativas_numero"
    BEFORE INSERT OR UPDATE OF "numero_tentativa", "avaliacao_id" ON "tentativas"
    FOR EACH ROW EXECUTE FUNCTION "fn_valida_numero_tentativa"();

-- ---------------------------------------------------------------------
-- A questão respondida deve pertencer ao mesmo micromódulo da
-- avaliação da tentativa.
-- ---------------------------------------------------------------------
CREATE FUNCTION "fn_valida_questao_resposta"() RETURNS trigger AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM "tentativas" t
          JOIN "avaliacoes" a ON a."id" = t."avaliacao_id"
          JOIN "questoes"   q ON q."micromodulo_id" = a."micromodulo_id"
         WHERE t."id" = NEW."tentativa_id"
           AND q."id" = NEW."questao_id"
    ) THEN
        RAISE EXCEPTION 'A questão não pertence ao micromódulo da avaliação desta tentativa.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_respostas_questao"
    BEFORE INSERT OR UPDATE OF "tentativa_id", "questao_id" ON "respostas"
    FOR EACH ROW EXECUTE FUNCTION "fn_valida_questao_resposta"();
