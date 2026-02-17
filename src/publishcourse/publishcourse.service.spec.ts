import { Test, TestingModule } from '@nestjs/testing';
import { ReviewcourseService } from './reviewcourse.service';
// import { PublishcourseService } from './publishcourse.service';

describe('PublishcourseService', () => {
  let service: ReviewcourseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ReviewcourseService],
    }).compile();

    service = module.get<ReviewcourseService>(ReviewcourseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
