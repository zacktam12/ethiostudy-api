-- CreateEnum
CREATE TYPE "QuizType" AS ENUM ('PRACTICE', 'SECTION_QUIZ', 'FINAL_EXAM');

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "type" "QuizType" NOT NULL DEFAULT 'SECTION_QUIZ';
