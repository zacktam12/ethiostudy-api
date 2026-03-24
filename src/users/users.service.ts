import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-users-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import * as fs from 'fs';
import * as path from 'path';
import 'multer';
import { randomUUID } from 'crypto';
import * as argon from 'argon2';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5MB

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        teacherProfile: {
          include: {
            verifications: true,
          },
        },
        _count: {
          select: { enrollments: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { password, hashedRefreshToken, _count, ...userWithoutSecrets } =
      user;

    return {
      success: true,
      data: {
        ...userWithoutSecrets,
        enrollmentCount: _count.enrollments,
      },
    };
  }

  async updateProfile(
    id: string,
    body: UpdateProfileDto,
    file?: Express.Multer.File,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('No user found!');
    }

    let avatarUrl = user.avatarUrl;

    //  handle avatar update if file exists
    if (file) {
      // delete old avatar if exists
      if (avatarUrl) {
        const oldPath = avatarUrl.replace('/uploads/', '');
        const fullPath = path.join(process.cwd(), 'uploads', oldPath);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      }

      avatarUrl = await this.uploadAvatar(file, id);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        ...(body.firstName && { firstName: body.firstName }),
        ...(body.lastName && { lastName: body.lastName }),
        ...(body.email && { email: body.email }),
        ...(body.phoneNumber && { phoneNumber: body.phoneNumber }),
        ...(body.bio && { bio: body.bio }),
        ...(avatarUrl && { avatarUrl }),
      },
    });

    const { password, hashedRefreshToken, ...userWithoutSecrets } = updatedUser;

    return {
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: userWithoutSecrets.id,
        email: userWithoutSecrets.email,
        firstName: userWithoutSecrets.firstName,
        lastName: userWithoutSecrets.lastName,
        phoneNumber: userWithoutSecrets.phoneNumber,
        avatarUrl: userWithoutSecrets.avatarUrl,
      },
    };
  }

  async addToWishlist(userId: string, courseId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Course not found');

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        wishlist: {
          connect: { id: courseId },
        },
      },
      include: {
        _count: {
          select: { wishlist: true },
        },
      },
    });

    return {
      message: 'Course added to wishlist.',
      wishlistCount: updatedUser._count.wishlist,
    };
  }

  async removeFromWishlist(userId: string, courseId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        wishlist: {
          disconnect: { id: courseId },
        },
      },
      include: {
        _count: {
          select: { wishlist: true },
        },
      },
    });

    return {
      message: 'Course removed from wishlist.',
      wishlistCount: updatedUser._count.wishlist,
    };
  }

  async getWishlist(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        wishlist: {
          include: {
            teacher: {
              include: { user: true },
            },
            category: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    const courses = user.wishlist.map((course) => ({
      id: course.id,
      title: course.title,
      shortDescription: course.shortDescription,
      slug: course.slug,
      price: course.price,
      discountPrice: course.discountPrice,
      rating: course.totalRating,
      enrollments: course.totalEnrollments,
      thumbnailUrl: course.thumbnailUrl,
      teacher: {
        name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`.trim(),
        headline: course.teacher.headline || 'Instructor',
      },
      educationalLevel: course.educationalLevel,
      category: {
        name: course.category?.name || 'Uncategorized',
        slug: course.category?.slug || 'uncategorized',
      },
      isInWishlist: true,
    }));

    return {
      success: true,
      data: {
        courses,
      },
    };
  }

  private async uploadAvatar(file: Express.Multer.File, userId: string) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (file.size > MAX_AVATAR_SIZE) {
      throw new BadRequestException('Avatar must be 5MB or less');
    }

    const uploadDir = path.join(process.cwd(), 'uploads', 'avatars', userId);

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, fileName);

    fs.writeFileSync(filePath, file.buffer);

    return `/uploads/avatars/${userId}/${fileName}`;
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const { currentPassword, newPassword, confirmPassword } = dto;

    // Check if new password and confirm password match
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match.',
      );
    }

    // Find the user
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.password) {
      throw new BadRequestException(
        'User does not have a password set (e.g., registered via OAuth).',
      );
    }

    // Verify current password
    const passwordMatches = await argon.verify(user.password, currentPassword);

    if (!passwordMatches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    // Check if new password is same as current password
    const sameAsOld = await argon.verify(user.password, newPassword);
    if (sameAsOld) {
      throw new BadRequestException(
        'New password cannot be the same as your current password.',
      );
    }

    // Hash the new password
    const hashedPassword = await argon.hash(newPassword);

    // Update the password
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
      },
    });

    return {
      message: 'Password changed successfully.',
    };
  }
}
