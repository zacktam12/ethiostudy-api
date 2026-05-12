import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../notifications/notifications.service';
import { FileService } from '../file/file.service';
import {
  SignupDto,
  SigninDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
} from './dto/auth.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';
import * as argon from 'argon2';
import * as crypto from 'crypto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { randomBytes } from 'crypto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private notificationsService: NotificationsService,
    private fileService: FileService,
  ) {}

  async signup(dto: SignupDto) {
    // generate the password hash
    const hash = await argon.hash(dto.password);

    // generate email verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date();
    verificationExpires.setHours(verificationExpires.getHours() + 24);

    try {
      // save the new user in the db
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phoneNumber: dto.phoneNumber,
          emailVerificationToken: verificationToken,
          emailVerificationExpires: verificationExpires,
        },
      });

      // Send verification email
      const emailSent = await this.notificationsService.sendVerificationEmail(
        user.email,
        user.firstName,
        verificationToken,
      );

      if (!emailSent) {
        this.logger.error(
          `Failed to send verification email to ${user.email} (${user.id})`,
        );
      }

      const {
        password,
        emailVerificationToken,
        emailVerificationExpires,
        ...userResponse
      } = user;
      return userResponse;
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002' // P2002 is unique constraint violation code
      ) {
        throw new ForbiddenException('Credentials taken');
      }
      throw error;
    }
  }

  async signin(dto: SigninDto) {
    // find the user by email
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email,
      },
    });

    // if user does not exist throw exception
    if (!user || !user.password)
      throw new ForbiddenException('Credentials incorrect');

    // compare password
    const pwMatches = await argon.verify(user.password, dto.password);

    // if password incorrect throw exception
    if (!pwMatches) throw new ForbiddenException('Credentials incorrect');

    if (!user.isEmailVerified)
      throw new ForbiddenException('Email not verified');

    // Check if user is suspended
    if (user.isSuspended)
      throw new ForbiddenException('Account suspended');

    // Check if 2FA is enabled
    if (user.isTwoFactorEnabled) {
      return {
        success: true,
        message: '2FA code required.',
        requires2FA: true,
        userId: user.id,
      };
    }

    const tokens = await this.getTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refresh_token);

    return this.formatAuthResponse(user, tokens);
  }

  async logout(userId: string) {
    await this.prisma.user.updateMany({
      where: {
        id: userId,
        hashedRefreshToken: {
          not: null,
        },
      },
      data: {
        hashedRefreshToken: null,
      },
    });
  }

  async refreshTokens(userId: string, rt: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });
    if (!user || !(user as any).hashedRefreshToken)
      throw new ForbiddenException('Access Denied');

    // Check if user is suspended
    if (user.isSuspended)
      throw new ForbiddenException('Account suspended');

    const rtMatches = await argon.verify((user as any).hashedRefreshToken, rt);
    if (!rtMatches) throw new ForbiddenException('Access Denied');

    const tokens = await this.getTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refresh_token);
    return tokens;
  }

  async updateRefreshToken(userId: string, rt: string) {
    const hash = await argon.hash(rt);
    await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        hashedRefreshToken: hash,
      },
    });
  }

  async googleLogin(req) {
    if (!req.user) {
      throw new ForbiddenException('No user from google');
    }

    // Check if user exists
    let user = await this.prisma.user.findUnique({
      where: { googleId: req.user.googleId },
    });

    if (!user) {
      user = await this.prisma.user.findUnique({
        where: { email: req.user.email },
      });
    }

    if (!user) {
      // Create new user if they don't exist
      user = await this.prisma.user.create({
        data: {
          email: req.user.email,
          firstName: req.user.firstName || 'Google',
          lastName: req.user.lastName || 'User',
          googleId: req.user.googleId,
          avatarUrl: req.user.picture,
        },
      });

      // Send welcome notification
      try {
        await this.notificationsService.sendWelcomeNotification(
          user.id,
          user.firstName,
          user.email,
        );
      } catch (error) {
        this.logger.error(
          `Failed to send Google welcome notification to ${user.email} (${user.id}):`,
          error,
        );
      }
    } else if (!user.googleId) {
      // Update existing user with googleId if missing
      user = await this.prisma.user.update({
        where: { email: user.email },
        data: { googleId: req.user.googleId },
      });
    }

    // Check if user is suspended
    if (user.isSuspended)
      throw new ForbiddenException('Account suspended');

    const tokens = await this.getTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refresh_token);

    return this.formatAuthResponse(user, tokens);
  }

  async googleLoginWithToken(accessToken: string) {
    try {
      const response = await fetch(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (!response.ok) {
        throw new ForbiddenException('Invalid Google access token');
      }

      const profile = await response.json();

      const reqUser = {
        email: profile.email,
        firstName: profile.given_name,
        lastName: profile.family_name,
        googleId: profile.sub,
        picture: profile.picture,
      };

      return this.googleLogin({ user: reqUser });
    } catch (error) {
      throw new ForbiddenException('Failed to verify Google token');
    }
  }

  async getTokens(
    userId: string,
    email: string,
    role: string,
  ): Promise<{ access_token: string; refresh_token: string }> {
    const payload = {
      sub: userId,
      email,
      role,
    };

    const secret = this.config.get('JWT_SECRET');
    const refreshSecret = this.config.get('JWT_REFRESH_SECRET');

    const [at, rt] = await Promise.all([
      this.jwt.signAsync(payload, {
        expiresIn: '1h',
        secret: secret,
      }),
      this.jwt.signAsync(payload, {
        expiresIn: '7d',
        secret: refreshSecret,
      }),
    ]);

    return {
      access_token: at,
      refresh_token: rt,
    };
  }

  async verifyEmail(token: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        emailVerificationToken: token,
      },
    });

    if (!user) throw new NotFoundException('Invalid verification token');

    if (user.isEmailVerified)
      throw new BadRequestException('Email is already verified');

    if (
      !user.emailVerificationExpires ||
      user.emailVerificationExpires < new Date()
    ) {
      throw new BadRequestException('Verification token has expired');
    }

    const updatedUser = await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      },
    });

    // Send welcome notification
    try {
      await this.notificationsService.sendWelcomeNotification(
        updatedUser.id,
        updatedUser.firstName,
        updatedUser.email,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send welcome notification to ${updatedUser.email} (${updatedUser.id}):`,
        error,
      );
    }

    const tokens = await this.getTokens(
      updatedUser.id,
      updatedUser.email,
      updatedUser.role,
    );
    await this.updateRefreshToken(updatedUser.id, tokens.refresh_token);

    return this.formatAuthResponse(updatedUser, tokens);
  }

  async resendVerificationEmail(dto: ResendVerificationEmailDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email,
      },
    });

    if (user && !user.isEmailVerified) {
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const verificationExpires = new Date();
      verificationExpires.setHours(verificationExpires.getHours() + 24);

      await this.prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          emailVerificationToken: verificationToken,
          emailVerificationExpires: verificationExpires,
        },
      });

      // Send verification email
      try {
        await this.notificationsService.sendVerificationEmail(
          user.email,
          user.firstName,
          verificationToken,
        );
      } catch (error) {
        this.logger.error(
          `Failed to send verification email to ${user.email} (${user.id}):`,
          error,
        );
      }
    }

    return {
      success: true,
      message:
        'If an account with that email exists, a verification email has been sent.',
    };
  }

  private formatAuthResponse(
    user: any,
    tokens: { access_token: string; refresh_token: string },
  ) {
    return {
      success: true,
      message: 'Authentication successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          avatarUrl: this.fileService.resolveUrl(user.avatarUrl),
        },
        tokens: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresIn: 3600,
        },
      },
    };
  }

  // ==================== PASSWORD RESET ====================

  async forgotPassword(dto: ForgotPasswordDto) {
    const { email } = dto;

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    // Don't reveal if email exists or not (security)
    if (!user) {
      this.logger.warn(
        `Password reset requested for non-existent email: ${email}`,
      );
      return {
        message: 'Password reset link has been sent via email.',
      };
    }

    // Generate secure token
    const token = randomBytes(32).toString('hex');

    // Set expiration to 1 hour from now
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);

    // Delete any existing tokens for this user
    await this.prisma.passwordResetToken.deleteMany({
      where: { userId: user.id },
    });

    // Save the new token
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt,
      },
    });

    // Send password reset email
    await this.notificationsService.sendPasswordResetEmail(
      user.email,
      user.firstName,
      token,
    );

    this.logger.log(`Password reset token generated for user: ${user.id}`);

    return {
      message: 'Password reset link has been sent via email.',
    };
  }

  async verifyResetToken(token: string) {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!resetToken) {
      return {
        tokenValid: false,
        message: 'Token is invalid or expired.',
      };
    }

    // Check if token has been used
    if (resetToken.usedAt) {
      return {
        tokenValid: false,
        message: 'Token has already been used.',
      };
    }

    // Check if token has expired
    if (resetToken.expiresAt < new Date()) {
      return {
        tokenValid: false,
        message: 'Token is invalid or expired.',
      };
    }

    return {
      tokenValid: true,
      userId: resetToken.userId,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const { token, newPassword, confirmPassword } = dto;

    // Check if passwords match
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match.',
      );
    }

    // Validate password strength
    if (!this.validatePasswordStrength(newPassword)) {
      throw new BadRequestException(
        'New password must be at least 6 characters and include an uppercase letter, a number, and a special character.',
      );
    }

    // Verify token
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      throw new BadRequestException('Token is invalid or expired.');
    }

    // Hash the new password
    const hashedPassword = await argon.hash(newPassword);

    // Update password and mark token as used in a transaction
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: resetToken.userId },
        data: { password: hashedPassword },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
    ]);

    this.logger.log(`Password reset successful for user: ${resetToken.userId}`);

    return {
      message: 'Password successfully reset.',
    };
  }

  private validatePasswordStrength(password: string): boolean {
    const minLength = 6;
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecialChar = /[@$!%*?&]/.test(password);

    return (
      password.length >= minLength &&
      hasUppercase &&
      hasLowercase &&
      hasNumber &&
      hasSpecialChar
    );
  }
}
