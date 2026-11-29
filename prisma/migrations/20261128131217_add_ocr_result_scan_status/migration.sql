-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('PENDING', 'SCANNING', 'DONE', 'ERROR');

-- AlterTable
ALTER TABLE "attachments" ADD COLUMN     "scanStatus" "ScanStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "ocr_results" (
    "id" TEXT NOT NULL,
    "attachmentId" TEXT NOT NULL,
    "fields" JSONB NOT NULL,
    "rawResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ocr_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ocr_results_attachmentId_key" ON "ocr_results"("attachmentId");

-- AddForeignKey
ALTER TABLE "ocr_results" ADD CONSTRAINT "ocr_results_attachmentId_fkey" FOREIGN KEY ("attachmentId") REFERENCES "attachments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
