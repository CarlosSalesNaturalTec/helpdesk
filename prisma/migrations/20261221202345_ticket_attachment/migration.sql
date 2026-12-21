-- CreateEnum
CREATE TYPE "AnexoOrigem" AS ENUM ('ABERTURA', 'CONCLUSAO');

-- CreateTable
CREATE TABLE "TicketAttachment" (
    "id" SERIAL NOT NULL,
    "ticketId" INTEGER NOT NULL,
    "origem" "AnexoOrigem" NOT NULL,
    "url" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "enviadoPorId" INTEGER NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TicketAttachment_ticketId_origem_idx" ON "TicketAttachment"("ticketId", "origem");

-- AddForeignKey
ALTER TABLE "TicketAttachment" ADD CONSTRAINT "TicketAttachment_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAttachment" ADD CONSTRAINT "TicketAttachment_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- E2: copia o anexo único de cada chamado para a tabela nova, como anexo de abertura enviado por
-- quem abriu o chamado, na data de abertura. Idempotente pelo NOT EXISTS. As colunas antigas ficam
-- (compatibilidade com a revisão anterior durante o deploy).
INSERT INTO "TicketAttachment" ("ticketId", "origem", "url", "nome", "tipo", "tamanho", "enviadoPorId", "criadoEm")
SELECT t."id", 'ABERTURA', t."anexoUrl", COALESCE(t."anexoNome", 'anexo'), COALESCE(t."anexoTipo", 'application/octet-stream'), COALESCE(t."anexoTamanho", 0), t."solicitanteId", t."criadoEm"
FROM "Ticket" t
WHERE t."anexoUrl" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "TicketAttachment" a WHERE a."ticketId" = t."id" AND a."url" = t."anexoUrl");
