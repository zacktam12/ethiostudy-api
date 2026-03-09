import {
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../notifications/notifications.service';
import { SignupDto, SigninDto } from './dto/auth.dto';
import * as argon from 'argon2';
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

    try {
      // save the new user in the db
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phoneNumber: dto.phoneNumber,
        },
      });

      const tokens = await this.getTokens(user.id, user.email, user.role);
      await this.updateRefreshToken(user.id, tokens.refresh_token);

      // Send welcome notification
      try {
        await this.notificationsService.sendWelcomeNotification(
          user.id,
          user.firstName,
          user.email,
        );
      } catch (error) {
        this.logger.error(
          `Failed to send welcome notification to ${user.email} (${user.id}):`,
          error,
        );
      }

      return this.formatAuthResponse(user, tokens);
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
