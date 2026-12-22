-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN     "localUnidadeId" INTEGER;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_localUnidadeId_fkey" FOREIGN KEY ("localUnidadeId") REFERENCES "Unidade"("id") ON DELETE SET NULL ON UPDATE CASCADE;
