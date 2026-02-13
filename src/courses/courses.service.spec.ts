import { PrismaService } from "src/prisma/prisma.service";
import { CoursesService } from "./courses.service";
import { Test, TestingModule } from "@nestjs/testing";
import { NotFoundException } from "@nestjs/common";


describe('CoursesService', () => {
  let service: CoursesService;
  let prisma: PrismaService;

  const mockCourse = {
    id: 'course_123',
    title: 'Introduction to Calculus',
    description: 'Learn calculus fundamentals...',
    shortDescription: 'Calc short desc',
    price: 299.99,
    discountPrice: 249.99,
    educationalLevel: 'Beginner',
    gradeLevel: '10',
    requirements: ['Math basics'],
    learningOutcomes: ['Understand derivatives'],
    thumbnailUrl: '/uploads/courses/course_123/thumb.jpg',
    previewVideoUrl: '/uploads/courses/course_123/preview.mp4',
    status: 'PUBLISHED',
    publishedAt: new Date(),
    teacher: {
      id: 'teacher_123',
      headline: 'Mathematics Instructor',
      user: {
        firstName: 'John',
        lastName: 'Doe',
      },
      _count: { enrollments: 1500 },
    },
    category: {
      id: 'cat_123',
      name: 'Mathematics',
      slug: 'mathematics',
    },
    sections: [
      {
        id: 'section_123',
        title: 'Limits and Continuity',
        lessons: [
          { id: 'lesson_1', duration: 1800 },
          { id: 'lesson_2', duration: 3600 },
        ],
      },
    ],
    enrollments: [{}, {}, {}], // just mock array for count
    ratings: [{ ratingValue: 5 }, { ratingValue: 4 }],
  };

  const mockPrisma = {
    course: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return course data successfully', async () => {
    mockPrisma.course.findUnique.mockResolvedValue(mockCourse);

    const result = await service.getCourseById('course_123');

    expect(result.success).toBe(true);
    expect(result.data.id).toBe(mockCourse.id);
    expect(result.data.totalLessons).toBe(2);
    expect(result.data.totalEnrollments).toBe(3);
    expect(result.data.totalRating).toBe(4.5);
  });

  it('should throw NotFoundException if course not found', async () => {
    mockPrisma.course.findUnique.mockResolvedValue(null);

    await expect(service.getCourseById('invalid_id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
