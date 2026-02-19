import { Module } from '@nestjs/common';
import { QuizAttemptService } from './quize-attempt.service';
import { QuizAttemptController } from './quize-attempt.controller';

@Module({
  providers: [QuizAttemptService],
  controllers: [QuizAttemptController]
})
export class QuizeAttemptModule {}
