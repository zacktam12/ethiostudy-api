import {
  Controller,
  Post,
  Param,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { QuizAttemptService } from './quize-attempt.service';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
// import { QuizAttemptService } from './quiz-attempt.service';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('quiz-attempt')
export class QuizAttemptController {
  constructor(private readonly quizAttemptService: QuizAttemptService) {}

  @UseGuards(JwtGuard)
  @Post(':quizId/start')
  @HttpCode(HttpStatus.CREATED)
  async startQuizAttempt(@Param('quizId') quizId: string, @GetUser('id') id: string) {
    return this.quizAttemptService.startQuizAttempt(
      quizId,
      id,
    );
  }
}
