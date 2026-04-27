import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchCourseDto } from './dto/search-course.dto';
// import { JwtGuard } from '../auth/guards/jwt-auth.guard';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('courses')
  async searchCourses(@Query() query: SearchCourseDto) {
    return this.searchService.searchCourses(query);
  }
}
