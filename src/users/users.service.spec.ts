import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import * as argon from 'argon2';

// Mock argon2
jest.mock('argon2');
const mockedArgon = argon as jest.Mocked<typeof argon>;

describe('UsersService', () => {
  let service: UsersService;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('changePassword', () => {
    const userId = 'user_1';
    const dto = {
      currentPassword: 'OldPassword123!',
      newPassword: 'NewStrongPassword456!',
      confirmPassword: 'NewStrongPassword456!',
    };

    it('should change password successfully', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: userId,
        email: 'test@example.com',
        password: 'hashed_old_password',
      });

      mockedArgon.verify.mockResolvedValueOnce(true); // current password matches
      mockedArgon.verify.mockResolvedValueOnce(false); // new password is different from old
      mockedArgon.hash.mockResolvedValue('hashed_new_password');
      mockPrisma.user.update.mockResolvedValue({
        id: userId,
        password: 'hashed_new_password',
      });

      const result = await service.changePassword(userId, dto);

      expect(result).toEqual({
        message: 'Password changed successfully.',
      });
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: {
          password: 'hashed_new_password',
        },
      });
    });

    it('should throw BadRequestException if new password and confirm password do not match', async () => {
      const invalidDto = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewStrongPassword456!',
        confirmPassword: 'DifferentPassword789!',
      };

      await expect(service.changePassword(userId, invalidDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.changePassword(userId, invalidDto)).rejects.toThrow(
        'New password and confirm password do not match.',
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.changePassword(userId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw UnauthorizedException if current password is incorrect', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: userId,
        email: 'test@example.com',
        password: 'hashed_old_password',
      });

      mockedArgon.verify.mockResolvedValueOnce(false); // current password does not match

      await expect(service.changePassword(userId, dto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.changePassword(userId, dto)).rejects.toThrow(
        'Current password is incorrect.',
      );
    });

    it('should throw BadRequestException if new password is same as current password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: userId,
        email: 'test@example.com',
        password: 'hashed_old_password',
      });

      mockedArgon.verify.mockResolvedValueOnce(true); // current password matches
      mockedArgon.verify.mockResolvedValueOnce(true); // new password same as old

      await expect(service.changePassword(userId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
