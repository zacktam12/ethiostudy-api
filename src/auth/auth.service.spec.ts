import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import * as argon from 'argon2';

// Mock argon2
jest.mock('argon2');
const mockedArgon = argon as jest.Mocked<typeof argon>;

describe('AuthService', () => {
  let service: AuthService;

  const mockPrisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    passwordResetToken: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((callbacks) => {
      if (Array.isArray(callbacks)) {
        return Promise.all(callbacks.map((cb) => cb));
      }
      return callbacks(mockPrisma);
    }),
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('mock-token'),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('mock-secret'),
  };

  const mockNotificationsService = {
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==================== PASSWORD RESET TESTS ====================

  describe('forgotPassword', () => {
    it('should generate reset token and send email for existing user', async () => {
      const dto = { email: 'test@example.com' };
      const mockUser = {
        id: 'user_1',
        email: 'test@example.com',
        firstName: 'John',
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockPrisma.passwordResetToken.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.passwordResetToken.create.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'mock-token',
      });

      const result = await service.forgotPassword(dto);

      expect(result).toEqual({
        message: 'Password reset link has been sent via email.',
      });
      expect(mockPrisma.passwordResetToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user_1' },
      });
      expect(mockPrisma.passwordResetToken.create).toHaveBeenCalled();
      expect(mockNotificationsService.sendPasswordResetEmail).toHaveBeenCalled();
    });

    it('should return same message for non-existent email (security)', async () => {
      const dto = { email: 'nonexistent@example.com' };

      mockPrisma.user.findUnique.mockResolvedValue(null);

      const result = await service.forgotPassword(dto);

      expect(result).toEqual({
        message: 'Password reset link has been sent via email.',
      });
      // Should NOT try to create a token for non-existent user
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
    });
  });

  describe('verifyResetToken', () => {
    it('should return valid for a valid token', async () => {
      const futureDate = new Date();
      futureDate.setHours(futureDate.getHours() + 1);

      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'valid-token',
        expiresAt: futureDate,
        usedAt: null,
        user: { id: 'user_1', email: 'test@example.com' },
      });

      const result = await service.verifyResetToken('valid-token');

      expect(result).toEqual({
        tokenValid: true,
        userId: 'user_1',
      });
    });

    it('should return invalid for non-existent token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(null);

      const result = await service.verifyResetToken('invalid-token');

      expect(result).toEqual({
        tokenValid: false,
        message: 'Token is invalid or expired.',
      });
    });

    it('should return invalid for already used token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'used-token',
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        user: { id: 'user_1' },
      });

      const result = await service.verifyResetToken('used-token');

      expect(result).toEqual({
        tokenValid: false,
        message: 'Token has already been used.',
      });
    });

    it('should return invalid for expired token', async () => {
      const pastDate = new Date();
      pastDate.setHours(pastDate.getHours() - 1);

      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'expired-token',
        expiresAt: pastDate,
        usedAt: null,
        user: { id: 'user_1' },
      });

      const result = await service.verifyResetToken('expired-token');

      expect(result).toEqual({
        tokenValid: false,
        message: 'Token is invalid or expired.',
      });
    });
  });

  describe('resetPassword', () => {
    const dto = {
      token: 'valid-token',
      newPassword: 'NewStrongPassword123!',
      confirmPassword: 'NewStrongPassword123!',
    };

    it('should reset password successfully', async () => {
      const futureDate = new Date();
      futureDate.setHours(futureDate.getHours() + 1);

      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'valid-token',
        expiresAt: futureDate,
        usedAt: null,
        user: { id: 'user_1', password: 'old-hashed-password' },
      });

      mockedArgon.hash.mockResolvedValue('new-hashed-password');
      mockPrisma.user.update.mockResolvedValue({ id: 'user_1' });
      mockPrisma.passwordResetToken.update.mockResolvedValue({ id: 'token_1' });

      const result = await service.resetPassword(dto);

      expect(result).toEqual({
        message: 'Password successfully reset.',
      });
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException if passwords do not match', async () => {
      const invalidDto = {
        token: 'valid-token',
        newPassword: 'NewStrongPassword123!',
        confirmPassword: 'DifferentPassword456!',
      };

      await expect(service.resetPassword(invalidDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if password does not meet strength requirements', async () => {
      const weakPasswordDto = {
        token: 'valid-token',
        newPassword: 'weak',
        confirmPassword: 'weak',
      };

      await expect(service.resetPassword(weakPasswordDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid token', async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(service.resetPassword(dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.resetPassword(dto)).rejects.toThrow(
        'Token is invalid or expired.',
      );
    });

    it('should throw BadRequestException for expired token', async () => {
      const pastDate = new Date();
      pastDate.setHours(pastDate.getHours() - 1);

      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: 'token_1',
        userId: 'user_1',
        token: 'expired-token',
        expiresAt: pastDate,
        usedAt: null,
        user: { id: 'user_1' },
      });

      await expect(service.resetPassword(dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
