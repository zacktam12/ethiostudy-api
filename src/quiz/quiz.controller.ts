import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QuizService } from './quiz.service';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { GenerateQuizDto } from './dto/generate-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { UserRole } from 'generated/prisma/enums';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
// import { UserRole } from '@prisma/client';
// import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('quizzes')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post('generate')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  async generateQuiz(
    @Body() dto: GenerateQuizDto,
    @GetUser('id') userId: string,
  ) {
    const result = await this.quizService.generateQuiz(dto, userId);

    return {
      success: true,
      message: 'Quiz generated successfully',
      data: result,
    };
  }

  @Post()
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  async createQuiz(
    @Body() dto: CreateQuizDto,
    @UploadedFile() file: Express.Multer.File,
    @GetUser('id') id: string,
  ) {
    const result = await this.quizService.createQuiz(dto, file, id);

    return {
      success: true,
      message: 'Quiz created successfully',
      data: result,
    };
  }

  @UseGuards(JwtGuard)
  @Get(':attemptId/results')
  async getQuizResults(
    @Param('attemptId') attemptId: string,
    @GetUser('id') userId: string,
  ) {
    const results = await this.quizService.getQuizResults(attemptId, userId);
    return {
      success: true,
      data: results,
    };
  }

  @Patch(':id/publish')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  async publishQuiz(
    @Param('id') quizId: string,
    @GetUser('id') userId: string,
  ) {
    const result = await this.quizService.publishQuiz(quizId, userId);
    return {
      success: true,
      message: 'Quiz published successfully',
      data: result,
    };
  }

  @Put(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  async updateQuiz(
    @Param('id') quizId: string,
    @Body() dto: UpdateQuizDto,
    @GetUser('id') userId: string,
  ) {
    const result = await this.quizService.updateQuiz(quizId, dto, userId);
    return {
      success: true,
      message: 'Quiz updated successfully',
      data: result,
    };
  }
}
