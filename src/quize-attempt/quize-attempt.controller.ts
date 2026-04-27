import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Body,
  Get,
} from '@nestjs/common';
import { QuizAttemptService } from './quize-attempt.service';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { SubmitQuizDto } from './dto/quiz-attempt.dto';

@UseGuards(JwtGuard)
@Controller('quiz-attempt')
export class QuizAttemptController {
  constructor(private readonly quizAttemptService: QuizAttemptService) {}

  @Post(':quizId/start')
  @HttpCode(HttpStatus.CREATED)
  async startQuizAttempt(
    @Param('quizId') quizId: string,
    @GetUser('id') id: string,
  ) {
    return this.quizAttemptService.startQuizAttempt(quizId, id);
  }

  @Post(':attemptId/submit')
  async submitQuiz(
    @Param('attemptId') attemptId: string,
    @Body() dto: SubmitQuizDto,
    @GetUser('id') id: string,
  ) {
    return this.quizAttemptService.submitQuizAnswers(attemptId, dto, id);
  }

  @Get('quiz/:quizId/attempts')
  async getQuizAttempts(
    @Param('quizId') quizId: string,
    @GetUser('id') id: string,
  ) {
    return this.quizAttemptService.getQuizAttempts(quizId, id);
  }

  @Get(':attemptId')
  async getAttemptDetails(
    @Param('attemptId') attemptId: string,
    @GetUser('id') id: string,
  ) {
    return this.quizAttemptService.getAttemptDetails(attemptId, id);
  }
}
