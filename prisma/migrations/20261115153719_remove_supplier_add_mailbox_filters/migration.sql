/*
  Warnings:

  - You are about to drop the column `supplierId` on the `email_messages` table. All the data in the column will be lost.
  - You are about to drop the `suppliers` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "email_messages" DROP CONSTRAINT "email_messages_supplierId_fkey";

-- AlterTable
ALTER TABLE "email_messages" DROP COLUMN "supplierId";

-- DropTable
DROP TABLE "suppliers";

-- DropEnum
DROP TYPE "Category";

-- CreateTable
CREATE TABLE "mail_box_filters" (
    "id" TEXT NOT NULL,
    "mailBoxId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "senderAddress" TEXT NOT NULL,
    "attachmentPattern" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mail_box_filters_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "mail_box_filters" ADD CONSTRAINT "mail_box_filters_mailBoxId_fkey" FOREIGN KEY ("mailBoxId") REFERENCES "mail_boxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
