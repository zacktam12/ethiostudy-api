import { Test, TestingModule } from '@nestjs/testing';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

describe('CoursesController', () => {
  let controller: CoursesController;
  let service: CoursesService;

  // Mock the CoursesService
  const mockCoursesService = {
    getCourseById: jest.fn(),
    createCourse: jest.fn(),
    // add other methods if needed
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CoursesController],
      providers: [
        {
          provide: CoursesService,
          useValue: mockCoursesService,
        },
      ],
    }).compile();

    controller = module.get<CoursesController>(CoursesController);
    service = module.get<CoursesService>(CoursesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCourseById', () => {
    it('should return course data', async () => {
      const courseId = 'course_123';
      const mockCourseData = {
        success: true,
        data: { id: courseId, title: 'Test Course' },
      };

      mockCoursesService.getCourseById.mockResolvedValue(mockCourseData);

      const result = await controller.getCourseById(courseId);
      expect(result).toEqual(mockCourseData);
      expect(mockCoursesService.getCourseById).toHaveBeenCalledWith(courseId);
    });
  });
});
