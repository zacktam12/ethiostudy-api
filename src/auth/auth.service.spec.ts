import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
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
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('mock-token'),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      if (key === 'JWT_SECRET') return 'mock-secret';
      if (key === 'JWT_REFRESH_SECRET') return 'mock-refresh-secret';
      return null;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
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

  describe('signin', () => {
    it('should return tokens for successful login without 2FA', async () => {
      const mockUser = {
        id: 'user_1',
        email: 'test@example.com',
        password: 'hashed_password',
        firstName: 'John',
        lastName: 'Doe',
        role: 'STUDENT',
        isTwoFactorEnabled: false,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedArgon.verify.mockResolvedValue(true);
      mockedArgon.hash.mockResolvedValue('hashed_token');
      mockPrisma.user.update.mockResolvedValue(mockUser);

      const result = await service.signin({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result).toHaveProperty('success', true);
      expect(result).not.toHaveProperty('requires2FA');
    });

    it('should return 2FA required response when 2FA is enabled', async () => {
      const mockUser = {
        id: 'user_1',
        email: 'test@example.com',
        password: 'hashed_password',
        firstName: 'John',
        lastName: 'Doe',
        role: 'STUDENT',
        isTwoFactorEnabled: true,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedArgon.verify.mockResolvedValue(true);

      const result = await service.signin({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result).toHaveProperty('requires2FA', true);
      expect(result).toHaveProperty('userId', 'user_1');
      expect(result).toHaveProperty('message', '2FA code required.');
    });

    it('should throw ForbiddenException for invalid email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.signin({
          email: 'invalid@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for invalid password', async () => {
      const mockUser = {
        id: 'user_1',
        email: 'test@example.com',
        password: 'hashed_password',
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedArgon.verify.mockResolvedValue(false);

      await expect(
        service.signin({
          email: 'test@example.com',
          password: 'wrongpassword',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('signup', () => {
    it('should create a new user and return tokens', async () => {
      const mockUser = {
        id: 'user_1',
        email: 'newuser@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'STUDENT',
      };

      mockPrisma.user.create.mockResolvedValue(mockUser);
      mockedArgon.hash.mockResolvedValue('hashed_password');
      mockPrisma.user.update.mockResolvedValue(mockUser);

      const result = await service.signup({
        email: 'newuser@example.com',
        password: 'password123',
        firstName: 'Jane',
        lastName: 'Doe',
      });

      expect(result).toHaveProperty('success', true);
      expect(result.data.user.email).toBe('newuser@example.com');
    });
  });

  describe('logout', () => {
    it('should clear refresh token for user', async () => {
      mockPrisma.user.updateMany.mockResolvedValue({ count: 1 });

      await service.logout('user_1');

      expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'user_1',
          hashedRefreshToken: { not: null },
        },
        data: {
          hashedRefreshToken: null,
        },
      });
    });
  });
});
