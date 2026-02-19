/*
  Warnings:

  - You are about to drop the column `lessonId` on the `quizzes` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[sectionId]` on the table `quizzes` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sectionId` to the `quizzes` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "quizzes" DROP CONSTRAINT "quizzes_lessonId_fkey";

-- DropIndex
DROP INDEX "quizzes_lessonId_key";

-- AlterTable
ALTER TABLE "quizzes" DROP COLUMN "lessonId",
ADD COLUMN     "sectionId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "quizzes_sectionId_key" ON "quizzes"("sectionId");

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "course_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
