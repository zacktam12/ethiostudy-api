import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { LessonNotesService } from './lesson-notes.service';
import { CreateLessonNoteDto } from './dto/create-lesson-note.dto';
import { UpdateLessonNoteDto } from './dto/update-lesson-note.dto';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';

@ApiTags('Lesson Notes')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtGuard)
export class LessonNotesController {
  constructor(private readonly lessonNotesService: LessonNotesService) {}

  @Post('lessons/:lessonId/notes')
  @ApiOperation({ summary: 'Create a new note for a lesson' })
  @ApiResponse({
    status: 201,
    description: 'The note has been successfully created.',
  })
  @ApiResponse({ status: 403, description: 'Forbidden. User not enrolled.' })
  @ApiParam({ name: 'lessonId', description: 'ID of the lesson' })
  async create(
    @Param('lessonId') lessonId: string,
    @Body() createLessonNoteDto: CreateLessonNoteDto,
    @GetUser('id') userId: string,
  ) {
    const note = await this.lessonNotesService.create(
      lessonId,
      userId,
      createLessonNoteDto,
    );
    return {
      success: true,
      message: 'Note created successfully',
      data: note,
    };
  }

  @Get('lessons/:lessonId/notes')
  @ApiOperation({
    summary: 'Get all notes for a lesson',
    description:
      'Returns all notes created by the authenticated user for a specific lesson, sorted by newest first',
  })
  @ApiResponse({ status: 200, description: 'Return all notes.' })
  @ApiParam({ name: 'lessonId', description: 'ID of the lesson' })
  async findAll(
    @Param('lessonId') lessonId: string,
    @GetUser('id') userId: string,
  ) {
    const notes = await this.lessonNotesService.findAll(lessonId, userId);
    return {
      success: true,
      data: notes,
    };
  }

  @Put('notes/:id')
  @ApiOperation({ summary: 'Update a note' })
  @ApiResponse({
    status: 200,
    description: 'The note has been successfully updated.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Not owner of the note.',
  })
  @ApiResponse({ status: 404, description: 'Note not found.' })
  @ApiParam({ name: 'id', description: 'ID of the note' })
  async update(
    @Param('id') id: string,
    @Body() updateLessonNoteDto: UpdateLessonNoteDto,
    @GetUser('id') userId: string,
  ) {
    const note = await this.lessonNotesService.update(
      id,
      userId,
      updateLessonNoteDto,
    );
    return {
      success: true,
      message: 'Note updated successfully',
      data: note,
    };
  }

  @Delete('notes/:id')
  @ApiOperation({ summary: 'Delete a note' })
  @ApiResponse({
    status: 200,
    description: 'The note has been successfully deleted.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Not owner of the note.',
  })
  @ApiResponse({ status: 404, description: 'Note not found.' })
  @ApiParam({ name: 'id', description: 'ID of the note' })
  async remove(@Param('id') id: string, @GetUser('id') userId: string) {
    await this.lessonNotesService.remove(id, userId);
    return {
      success: true,
      message: 'Note deleted successfully',
    };
  }
}
