import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import 'multer';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeacherApplicationDto } from './dto/create-teacher-application.dto';
import { User } from '../../generated/prisma/client';

@Injectable()
export class TeachersService {
  constructor(private prisma: PrismaService) {}

  async applyForTeacher(
    user: User,
    dto: CreateTeacherApplicationDto,
    document: Express.Multer.File,
  ) {
    if (!document) {
      throw new BadRequestException('Verification document is required');
    }

    // 1. Check if user already has a teacher profile
    const existingProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId: user.id },
    });

    if (existingProfile) {
      throw new ConflictException(
        'User already has a teacher profile application',
      );
    }

    // 2. Save File Locally
    const documentUrl = await this.saveFileLocally(document);

    // 3. Create Profile and Verification in a transaction
    const result = await this.prisma.$transaction(async (prisma) => {
      // Create the profile
      const teacherProfile = await prisma.teacherProfile.create({
        data: {
          userId: user.id,
          headline: dto.headline,
          bio: dto.bio,
          expertise: dto.expertise,
          status: 'PENDING',
        },
      });

      // Create the verification record linked to the profile
      const verification = await prisma.teacherVerification.create({
        data: {
          teacherId: teacherProfile.id,
          documentUrl: documentUrl,
          documentType: dto.documentType,
          status: 'PENDING',
        },
      });

      return { teacherProfile, verification };
    });

    return {
      success: true,
      message: 'Teacher application submitted successfully',
      data: result,
    };
  }

  private async saveFileLocally(file: Express.Multer.File): Promise<string> {
    const uploadDir = path.join(process.cwd(), 'uploads', 'verifications');

    // Ensure directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filename = `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`;
    const filePath = path.join(uploadDir, filename);

    // Write file to disk
    fs.writeFileSync(filePath, file.buffer);

    // Return the path relative to the project root (or how it should be accessed via static assets)
    return `/uploads/verifications/${filename}`;
  }
}
