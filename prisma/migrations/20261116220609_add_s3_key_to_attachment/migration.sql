/*
  Warnings:

  - You are about to drop the column `storagePath` on the `attachments` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "attachments" DROP COLUMN "storagePath",
ADD COLUMN     "s3Key" TEXT;
