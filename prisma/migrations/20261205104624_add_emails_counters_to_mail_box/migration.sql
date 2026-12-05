-- AlterTable
ALTER TABLE "mail_boxes" ADD COLUMN     "emailsTotal" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastSyncEmailsNew" INTEGER NOT NULL DEFAULT 0;
