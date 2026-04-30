import {
  Body,
  Controller,
  Delete,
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
import { getMulterOptions, FileType } from '../file/multer.config';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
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
import { AddQuestionsDto } from './dto/add-question.dto';

@ApiTags('Quizzes')
@ApiBearerAuth()
@Controller('quizzes')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post('generate')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.DOCUMENT)))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Generate a quiz using AI based on section content or an uploaded file',
  })
  @ApiResponse({ status: 201, description: 'Quiz generated successfully' })
  @ApiResponse({
    status: 400,
    description: 'Bad request or AI generation failed',
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Not the course owner' })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async generateQuiz(
    @Body() dto: GenerateQuizDto,
    @UploadedFile() file: Express.Multer.File,
    @GetUser('id') userId: string,
  ) {
    const result = await this.quizService.generateQuiz(dto, userId, file);

    return {
      success: true,
      message: 'Quiz generated successfully',
      data: result,
    };
  }

  @Post()
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.DOCUMENT)))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Create a quiz manually or via bulk upload' })
  @ApiResponse({ status: 201, description: 'Quiz created successfully' })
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
  @ApiOperation({ summary: 'Get results for a specific quiz attempt' })
  @ApiResponse({ status: 200, description: 'Results retrieved successfully' })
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
  @ApiOperation({
    summary: 'Publish a draft quiz to make it visible to students',
  })
  @ApiResponse({ status: 200, description: 'Quiz published successfully' })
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
  @ApiOperation({ summary: 'Update a quiz and its questions' })
  @ApiResponse({ status: 200, description: 'Quiz updated successfully' })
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

  // GET QUIZ
  @UseGuards(JwtGuard)
  @Get(':id')
  getQuiz(@Param('id') id: string, @GetUser('id') userId: string) {
    return this.quizService.getQuiz(id, userId);
  }

  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @Post(':id/questions')
  addQuestions(
    @Param('id') id: string,
    @Body() dto: AddQuestionsDto,
    @GetUser('id') userId: string,
  ) {
    return this.quizService.addQuestionsToQuiz(id, dto.questions, userId);
  }

  // DELETE QUIZ
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @Delete(':id')
  deleteQuiz(@Param('id') id: string, @GetUser('id') userId: string) {
    return this.quizService.deleteQuiz(id, userId);
  }
}
