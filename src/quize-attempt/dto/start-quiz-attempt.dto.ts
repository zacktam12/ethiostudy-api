import { QuizAttemptStatus } from 'generated/prisma/enums';

export class CreateQuizAttemptDto {
  studentId: string;
  quizId: string;

  status?: QuizAttemptStatus; // defaults to IN_PROGRESS
  totalQuestions?: number;

  score?: number;
  correctAnswers?: number;
  percentage?: number;

  timeSpent?: number;
  startedAt?: Date;
  completedAt?: Date;
}
