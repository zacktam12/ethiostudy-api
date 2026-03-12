import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../notifications/notifications.service';
import {
  SignupDto,
  SigninDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
} from './dto/auth.dto';
import * as argon from 'argon2';
import * as crypto from 'crypto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private notificationsService: NotificationsService,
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

      const { password, ...userWithoutPassword } = user;
      return userWithoutPassword;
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

    const tokens = await this.getTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refresh_token);

    return this.formatAuthResponse(user, tokens);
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

    if (!user) throw new NotFoundException('User not found');

    if (user.isEmailVerified)
      throw new BadRequestException('Email is already verified');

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
      const emailSent = await this.notificationsService.sendVerificationEmail(
        user.email,
        user.firstName,
        verificationToken,
      );

      if (!emailSent) {
        throw new InternalServerErrorException(
          'Failed to send verification email',
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to send verification email to ${user.email} (${user.id}):`,
        error,
      );
      throw new InternalServerErrorException(
        'Failed to send verification email. Please try again later.',
      );
    }

    return {
      success: true,
      message: 'Verification email sent successfully',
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
        },
        tokens: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresIn: 3600,
        },
      },
    };
  }
}
