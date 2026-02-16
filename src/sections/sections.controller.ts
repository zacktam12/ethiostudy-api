import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  
  UseGuards,
} from '@nestjs/common';
import { SectionsService } from './sections.service';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
// import { ReorderSectionsDto } from './dto/reorder-sections.dto';
// import { AuthGuard } from '@nestjs/passport';
import { ReorderSectionsDto } from './dto/reorder-section.dto';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
// import { AuthGuard } from 'src/auth/guards/jwt-auth.guard';

@Controller()
@UseGuards(JwtGuard)
export class SectionsController {
  constructor(private readonly sectionsService: SectionsService) {}

  @Post('courses/:courseId/sections')
  async create(
    @Param('courseId') courseId: string,
    @Body() dto: CreateSectionDto,
    @GetUser('id') userId: string,
  ) {
    const section = await this.sectionsService.create(
      courseId,
      dto,
      userId,
    );

    return {
      success: true,
      message: 'Section created successfully',
      data: section,
    };
  }

  @Put('sections/:id')
  async update(@Param('id') id: string, @Body() dto: UpdateSectionDto,  @GetUser('id') userId: string) {
    const section = await this.sectionsService.update(id, dto, userId);

    return {
      success: true,
      message: 'Section updated successfully',
      data: section,
    };
  }

  @Delete('sections/:id')
  async delete(@Param('id') id: string,  @GetUser('id') userId: string) {
    await this.sectionsService.delete(id, userId);

    return {
      success: true,
      message: 'Section deleted successfully',
    };
  }

  @Patch('sections/reorder')
  async reorder(@Body() dto: ReorderSectionsDto,  @GetUser('id') userId: string) {
    await this.sectionsService.reorder(dto, userId);

    return {
      success: true,
      message: 'Sections reordered successfully',
    };
  }

  @Get('sections/:id')
  async getSection(@Param('id') id: string){
    return await this.sectionsService.getSection(id);
  }

  @Get('courses/:id/sections')
  getAllSection(@Param('id') id: string){
    return this.sectionsService.getAllSections(id);
  }


}
