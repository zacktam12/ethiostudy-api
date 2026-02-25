import { ApiProperty } from '@nestjs/swagger';

export class AdminPaginationDto {
  @ApiProperty({ description: 'Total number of items' })
  total: number;

  @ApiProperty({ description: 'Current page number' })
  page: number;

  @ApiProperty({ description: 'Number of items per page' })
  limit: number;

  @ApiProperty({ description: 'Total number of pages' })
  totalPages: number;
}

export class AdminTeacherDto {
  @ApiProperty({ description: 'Teacher name' })
  name: string;

  @ApiProperty({ description: 'Teacher email' })
  email: string;

  @ApiProperty({ description: 'Teacher headline/bio' })
  headline: string;
}

export class AdminVerificationDto {
  @ApiProperty({ description: 'Verification ID' })
  id: string;

  @ApiProperty({ description: 'Teacher ID' })
  teacherId: string;

  @ApiProperty({ description: 'Document type' })
  documentType: string;

  @ApiProperty({ description: 'Document URL' })
  documentUrl: string;

  @ApiProperty({ description: 'Verification status' })
  status: string;

  @ApiProperty({ description: 'Submission date' })
  submittedAt: Date;

  @ApiProperty({ description: 'Teacher information' })
  teacher: AdminTeacherDto;
}

export class AdminVerificationListResponseDto {
  @ApiProperty({ description: 'List of pending verifications' })
  verifications: AdminVerificationDto[];

  @ApiProperty({ description: 'Pagination information' })
  pagination: AdminPaginationDto;
}

export class AdminCourseTeacherDto {
  @ApiProperty({ description: 'Teacher name' })
  name: string;

  @ApiProperty({ description: 'Teacher email' })
  email: string;
}

export class AdminCourseDto {
  @ApiProperty({ description: 'Course ID' })
  id: string;

  @ApiProperty({ description: 'Course title' })
  title: string;

  @ApiProperty({ description: 'Course status' })
  status: string;

  @ApiProperty({ description: 'Teacher information' })
  teacher: AdminCourseTeacherDto;

  @ApiProperty({ description: 'Category name' })
  category: string;

  @ApiProperty({ description: 'Number of enrollments' })
  enrollments: number;

  @ApiProperty({ description: 'Average rating' })
  rating: number;

  @ApiProperty({ description: 'Total revenue' })
  revenue: number;

  @ApiProperty({ description: 'Publication date' })
  publishedAt: Date;

  @ApiProperty({ description: 'Creation date' })
  createdAt: Date;
}

export class AdminCourseListResponseDto {
  @ApiProperty({ description: 'List of courses' })
  courses: AdminCourseDto[];

  @ApiProperty({ description: 'Pagination information' })
  pagination: AdminPaginationDto;
}

export class AdminVerificationActionResponseDto {
  @ApiProperty({ description: 'Verification ID' })
  verificationId: string;

  @ApiProperty({ description: 'Teacher ID' })
  teacherId: string;

  @ApiProperty({ description: 'Verification status' })
  status: string;

  @ApiProperty({ description: 'Admin who processed the verification' })
  approvedBy?: string;

  @ApiProperty({ description: 'Admin who rejected the verification' })
  rejectedBy?: string;

  @ApiProperty({ description: 'Processing date' })
  approvedAt?: Date;

  @ApiProperty({ description: 'Rejection date' })
  rejectedAt?: Date;
}

export class AdminCourseActionResponseDto {
  @ApiProperty({ description: 'Course ID' })
  id: string;

  @ApiProperty({ description: 'Course title' })
  title: string;

  @ApiProperty({ description: 'Course status' })
  status: string;

  @ApiProperty({ description: 'Unpublish date' })
  unpublishedAt?: Date;

  @ApiProperty({ description: 'Deletion date' })
  deletedAt?: Date;
}

export class AdminSuccessResponseDto<T> {
  @ApiProperty({ description: 'Success status' })
  success: boolean;

  @ApiProperty({ description: 'Success message' })
  message: string;

  @ApiProperty({ description: 'Response data' })
  data: T;
}
