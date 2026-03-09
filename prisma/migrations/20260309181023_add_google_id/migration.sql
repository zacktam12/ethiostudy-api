/*
  Warnings:

  - A unique constraint covering the columns `[googleId]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "googleId" TEXT,
ALTER COLUMN "password" DROP NOT NULL;

-- Add check constraint for authentication method
ALTER TABLE "users" ADD CONSTRAINT "users_auth_method_check" CHECK ("password" IS NOT NULL OR "googleId" IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");
