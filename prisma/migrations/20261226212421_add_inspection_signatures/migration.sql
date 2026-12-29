-- AlterTable
ALTER TABLE "Inspection" ADD COLUMN "clientRepresentativeName" TEXT;
ALTER TABLE "Inspection" ADD COLUMN "clientSignature" TEXT;
ALTER TABLE "Inspection" ADD COLUMN "inspectorSignature" TEXT;
ALTER TABLE "Inspection" ADD COLUMN "signedAt" DATETIME;
