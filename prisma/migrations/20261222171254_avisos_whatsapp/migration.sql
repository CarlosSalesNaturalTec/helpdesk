-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avisosWhatsApp" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "WhatsAppSituacao" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "desconectadoDesde" TIMESTAMP(3),
    "alertadoEm" TIMESTAMP(3),

    CONSTRAINT "WhatsAppSituacao_pkey" PRIMARY KEY ("id")
);
