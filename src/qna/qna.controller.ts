import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { QnaService } from './qna.service';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { CreateQNAMessageDto } from './dto/create-qna-message.dto';
import { GetQuestionsDto } from './dto/get-questions.dto';
import { CreateAnswerDto } from './dto/create-answer.dto';

@ApiTags('Q&A')
@Controller()
export class QnaController {
  constructor(private readonly qnaService: QnaService) {}

  @ApiOperation({ summary: 'Create a new question for a lesson' })
  @ApiResponse({ status: 201, description: 'Question created successfully.' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @Post('lessons/:lessonId/questions')
  async createQuestion(
    @Param('lessonId') lessonId: string,
    @Body() body: CreateQNAMessageDto,
    @Req() req: any,
  ) {
    const authorId = req.user?.id;
    return this.qnaService.createQuestion(
      lessonId,
      {
        title: body.title,
        content: body.content,
        sectionId: body.sectionId,
        courseId: body.courseId,
      },
      authorId,
    );
  }

  @ApiOperation({ summary: 'Get all questions for a lesson' })
  @ApiResponse({
    status: 200,
    description: 'List of questions retrieved successfully.',
  })
  @Get('lessons/:lessonId/questions')
  async getQuestions(
    @Param('lessonId') lessonId: string,
    @Query() query: GetQuestionsDto,
  ) {
    return this.qnaService.getQuestions(lessonId, query);
  }

  @ApiOperation({ summary: 'Toggle upvote for a question' })
  @ApiResponse({
    status: 200,
    description: 'Returns updated question with new upvotes target.',
  })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @Post('questions/:questionId/upvote')
  async toggleQuestionUpvote(
    @Param('questionId') questionId: string,
    @Req() req: any,
  ) {
    const userId = req.user?.id;
    return this.qnaService.toggleQuestionUpvote(questionId, userId);
  }

  @ApiOperation({ summary: 'Post an answer or a nested reply to a question' })
  @ApiResponse({ status: 201, description: 'Answer posted successfully.' })
  @ApiParam({ name: 'questionId', description: 'ID of the question to answer' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @Post('questions/:questionId/answers')
  async createAnswer(
    @Param('questionId') questionId: string,
    @Body() body: CreateAnswerDto,
    @Req() req: any,
  ) {
    const authorId = req.user?.id;
    return this.qnaService.createAnswer(
      questionId,
      {
        content: body.content,
        parentAnswerId: body.parentAnswerId,
      },
      authorId,
    );
  }

  @ApiOperation({ summary: 'Toggle upvote for an answer' })
  @ApiResponse({
    status: 200,
    description: 'Returns updated answer with new upvotes target.',
  })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @Post('answers/:answerId/upvote')
  async toggleAnswerUpvote(
    @Param('answerId') answerId: string,
    @Req() req: any,
  ) {
    const userId = req.user?.id;
    return this.qnaService.toggleAnswerUpvote(answerId, userId);
  }
}
