import { ApiProperty } from '@nestjs/swagger';

export class TeacherProfileStatsDto {
  @ApiProperty({ example: 450 })
  totalReviews: number;

  @ApiProperty({ example: 1248 })
  totalStudents: number;

  @ApiProperty({ example: 4 })
  activeCourses: number;

  @ApiProperty({ example: 4.8 })
  averageRating: number | string;
}

export class TeacherProfileCourseDto {
  @ApiProperty({ example: 'c1' })
  id: string;

  @ApiProperty({ example: 'Intro to Math' })
  title: string;

  @ApiProperty({ example: '/images/thumb.jpg' })
  thumbnail: string;

  @ApiProperty({ example: 'Mathematics' })
  category: string;

  @ApiProperty({ example: 4.9 })
  rating: number;

  @ApiProperty({ example: 420 })
  reviewsCount: number;

  @ApiProperty({ example: 850 })
  studentsCount: number;

  @ApiProperty({ example: 450 })
  price: number;

  @ApiProperty({ example: 500, required: false })
  originalPrice?: number;

  @ApiProperty({ example: true })
  isPopular: boolean;

  @ApiProperty({ example: true })
  isTopRated: boolean;
}

export class TeacherProfileDataDto {
  @ApiProperty({ example: 't123' })
  id: string;

  @ApiProperty({ example: 'Dr. Abebe Bekele' })
  name: string;

  @ApiProperty({ example: 'Senior Mathematics Instructor' })
  title: string;

  @ApiProperty({ example: 'https://i.pravatar.cc/150?u=abebe' })
  avatar: string;

  @ApiProperty({
    example: 'Passionate educator with over 15 years of experience.',
  })
  bio: string;

  @ApiProperty({ type: TeacherProfileStatsDto })
  stats: TeacherProfileStatsDto;

  @ApiProperty({ example: ['Calculus', 'Algebra'] })
  expertise: string[];

  @ApiProperty({
    example: {
      twitter: 'https://twitter.com/abebe',
      github: 'https://github.com/abebe',
    },
  })
  socialLinks: Record<string, string>;

  @ApiProperty({ type: [TeacherProfileCourseDto] })
  courses: TeacherProfileCourseDto[];
}

export class GetTeacherProfileResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: TeacherProfileDataDto })
  data: TeacherProfileDataDto;
}
