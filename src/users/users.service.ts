import { BadRequestException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-users-profile.dto';

import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5MB

export interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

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

  // async updateProfile(userId: string, data: any) {
  //   // Logic for file upload and update would be here
  //   // This is a placeholder as file upload setup (Multer/Cloudinary) is extensive
  //   const user = await this.prisma.user.update({
  //     where: { id: userId },
  //     data: {
  //       ...data,
  //     },
  //   });

  //   const { password, hashedRefreshToken, ...userWithoutSecrets } = user;

  //   return {
  //     success: true,
  //     data: userWithoutSecrets,
  //   };
  // }





async updateProfile(
  id: string,
  body: UpdateProfileDto,
  file?: MulterFile,
) {
  const user = await this.prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new NotFoundException('No user found!');
  }

  let avatarUrl = user.avatarUrl;

  // 👇 handle avatar update if file exists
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

  const { password, hashedRefreshToken, ...userWithoutSecrets } =
    updatedUser;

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



private async uploadAvatar(
  file: MulterFile,
  userId: string,
) {
  if (!file) {
    throw new BadRequestException('No file provided');
  }

  if (file.size > MAX_AVATAR_SIZE) {
    throw new BadRequestException('Avatar must be 5MB or less');
  }

const uploadDir = path.join(
  process.cwd(),
  'uploads',
  'avatars',
  userId,
);


  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const ext = path.extname(file.originalname);
  const fileName = `${randomUUID()}${ext}`;
  const filePath = path.join(uploadDir, fileName);

  fs.writeFileSync(filePath, file.buffer);

  return `/uploads/avatars/${userId}/${fileName}`;
}



}
