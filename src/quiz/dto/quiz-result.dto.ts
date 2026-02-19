export class QuizQuestionResultDto {
  question: string;
  userAnswer?: string; 
  correctAnswer?: string; 
  isCorrect: boolean;
}

export class QuizResultsDto {
  attemptId: string;
  score: number;
  passed: boolean;
  timeTaken?: number; 
  questions: QuizQuestionResultDto[];
  completedAt?: Date;
}
