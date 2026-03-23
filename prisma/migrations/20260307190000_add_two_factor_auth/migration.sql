-- AlterTable
ALTER TABLE "users" ADD COLUMN "isTwoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "twoFactorSecret" TEXT;
