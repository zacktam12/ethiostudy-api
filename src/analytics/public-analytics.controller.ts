import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@Controller('public/analytics')
export class PublicAnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('platform-statistics')
  @ApiOperation({ summary: 'Get overall platform statistics for the homepage' })
  async getPlatformStatistics() {
    return this.analyticsService.getPlatformStatistics();
  }
}
