import { Module } from '@nestjs/common';
import { QuizAttemptService } from './quize-attempt.service';
import { QuizAttemptController } from './quize-attempt.controller';
import { ProgressModule } from '../progress/progress.module';

@Module({
  imports: [ProgressModule],
  providers: [QuizAttemptService],
  controllers: [QuizAttemptController],
})
export class QuizeAttemptModule {}
