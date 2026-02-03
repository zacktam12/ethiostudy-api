import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // tobe updated while implmenting profile update and get user profile
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        _count: {
          select: { enrollments: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { password, hashedRefreshToken, _count, ...userWithoutSecrets } = user;

    return {
      success: true,
      data: {
        ...userWithoutSecrets,
        enrollmentCount: _count.enrollments,
      },
    };
  }

  async updateProfile(userId: string, data: any) {
    // Logic for file upload and update would be here
    // This is a placeholder as file upload setup (Multer/Cloudinary) is extensive
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...data,
      },
    });

    const { password, hashedRefreshToken, ...userWithoutSecrets } = user;

    return {
      success: true,
      data: userWithoutSecrets,
    };
  }
}
