-- AlterTable
ALTER TABLE "users" ADD COLUMN     "encryptedPhoneNumber" TEXT,
ADD COLUMN     "encryptedTelegramChatId" TEXT,
ADD COLUMN     "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "telegramLinked" BOOLEAN NOT NULL DEFAULT false;
