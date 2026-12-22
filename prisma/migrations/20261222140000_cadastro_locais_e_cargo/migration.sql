-- E4 (MEL-07, MEL-08): função/cargo do usuário e cadastro de Locais por Unidade.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "cargo" VARCHAR(60);

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN "localId" INTEGER;

-- CreateTable
CREATE TABLE "Local" (
    "id" SERIAL NOT NULL,
    "unidadeId" INTEGER NOT NULL,
    "nome" VARCHAR(60) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Local_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Ticket_localId_idx" ON "Ticket"("localId");

-- Nome único na Unidade sem diferença de caixa. O Prisma não declara índice por expressão:
-- este índice vive só aqui. Não o remova numa migração futura.
CREATE UNIQUE INDEX "Local_unidadeId_nome_lower_key" ON "Local"("unidadeId", lower("nome"));

-- AddForeignKey
ALTER TABLE "Local" ADD CONSTRAINT "Local_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "Unidade"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_localId_fkey" FOREIGN KEY ("localId") REFERENCES "Local"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Carga inicial: um Local por (Unidade, texto sem diferença de caixa), com a grafia mais frequente
-- e desempate alfabético. O texto é normalizado (espaços) antes de comparar. A coluna
-- Ticket.local comporta 100 caracteres e Local.nome, 60: um texto acima do teto (que a aplicação
-- nunca aceitou) fica de fora, como "Outro", em vez de derrubar o deploy.
INSERT INTO "Local" ("unidadeId", "nome", "atualizadoEm")
SELECT DISTINCT ON (g."unidadeId", lower(g."nome")) g."unidadeId", g."nome", CURRENT_TIMESTAMP
FROM (
    SELECT t."unidadeId", btrim(regexp_replace(t."local", '\s+', ' ', 'g')) AS "nome", count(*) AS "total"
    FROM "Ticket" t
    WHERE t."local" IS NOT NULL
    GROUP BY 1, 2
) g
WHERE char_length(g."nome") BETWEEN 2 AND 60
ORDER BY g."unidadeId", lower(g."nome"), g."total" DESC, g."nome" ASC;

UPDATE "Ticket" t
SET "localId" = l."id"
FROM "Local" l
WHERE t."local" IS NOT NULL
  AND l."unidadeId" = t."unidadeId"
  AND lower(l."nome") = lower(btrim(regexp_replace(t."local", '\s+', ' ', 'g')));
