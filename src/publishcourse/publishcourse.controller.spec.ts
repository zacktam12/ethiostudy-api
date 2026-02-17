import { Test, TestingModule } from '@nestjs/testing';
import { ReviewcourseController } from './reviewcourse.controller';
// import { ReviewcourseController } from './reviewcourse.controller';

describe('ReviewcourseController', () => {
  let controller: ReviewcourseController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewcourseController],
    }).compile();

    controller = module.get<ReviewcourseController>(ReviewcourseController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
