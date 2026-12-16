import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto';

const ARGON2_OPTS: argon2.Options & { raw?: false } = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB (safe for 512MB Render tier)
  timeCost: 2,
  parallelism: 1,
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  private getCookieOptions(maxAgeMs: number, path = '/', httpOnly = true) {
    const isProd =
      this.configService.get<string>('NODE_ENV') === 'production' ||
      this.configService.get<string>('COOKIE_SECURE') === 'true';

    return {
      httpOnly,
      secure: isProd,
      sameSite: 'lax' as const,
      path,
      maxAge: maxAgeMs,
    };
  }

  private async issueSessionCookies(
    res: Response,
    user: { id: string; email: string },
    deviceName?: string,
    ipAddress?: string,
    existingSessionId?: string,
  ): Promise<void> {
    const refreshRaw = randomBytes(48).toString('base64url');
    const refreshHash = this.hashToken(refreshRaw);
    const refreshDays = Number(this.configService.get<string>('JWT_REFRESH_EXPIRES_DAYS') || 7);
    const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

    let sessionId: string;
    if (existingSessionId) {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.userSession.update({
          where: { id: existingSessionId },
          data: { revokedAt: new Date() },
        });
        return tx.userSession.create({
          data: {
            userId: user.id,
            refreshTokenHash: refreshHash,
            deviceName: deviceName?.slice(0, 120) || 'Web Browser',
            ipAddress: ipAddress?.slice(0, 45) || null,
            expiresAt,
          },
        });
      });
      sessionId = updated.id;
    } else {
      const created = await this.prisma.userSession.create({
        data: {
          userId: user.id,
          refreshTokenHash: refreshHash,
          deviceName: deviceName?.slice(0, 120) || 'Web Browser',
          ipAddress: ipAddress?.slice(0, 45) || null,
          expiresAt,
        },
      });
      sessionId = created.id;
    }

    const accessExpiresIn = (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
      '15m') as NonNullable<Parameters<JwtService['signAsync']>[1]>['expiresIn'];
    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, sid: sessionId },
      {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: accessExpiresIn,
      },
    );

    const csrfToken = randomBytes(24).toString('base64url');
    const refreshMaxAge = refreshDays * 24 * 60 * 60 * 1000;

    res.cookie('access_token', accessToken, this.getCookieOptions(15 * 60 * 1000, '/', true));
    res.cookie('refresh_token', refreshRaw, this.getCookieOptions(refreshMaxAge, '/api/v1/auth', true));
    res.cookie('csrf_token', csrfToken, this.getCookieOptions(refreshMaxAge, '/', false));
  }

  clearCookies(res: Response): void {
    const isProd =
      this.configService.get<string>('NODE_ENV') === 'production' ||
      this.configService.get<string>('COOKIE_SECURE') === 'true';

    res.clearCookie('access_token', { path: '/', httpOnly: true, secure: isProd, sameSite: 'lax' });
    res.clearCookie('refresh_token', {
      path: '/api/v1/auth',
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
    });
    res.clearCookie('csrf_token', { path: '/', httpOnly: false, secure: isProd, sameSite: 'lax' });
  }

  async register(
    dto: RegisterDto,
    res: Response,
    deviceName?: string,
    ipAddress?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTS);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: dto.fullName.trim(),
          preferences: {
            create: {
              timezone: dto.timezone || 'Asia/Kolkata',
              currencyCode: (dto.currencyCode || 'INR').toUpperCase(),
              locale: dto.locale || 'en-IN',
              weekStartsOn: dto.weekStartsOn ?? 0,
            },
          },
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          createdAt: true,
          preferences: true,
        },
      });

      await tx.auditEvent.create({
        data: {
          userId: created.id,
          action: 'AUTH_REGISTER',
          entityType: 'USER',
          entityId: created.id,
        },
      });

      return created;
    });

    await this.issueSessionCookies(res, { id: user.id, email: user.email }, deviceName, ipAddress);
    return { data: user };
  }

  async login(
    dto: LoginDto,
    res: Response,
    deviceName?: string,
    ipAddress?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { preferences: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.issueSessionCookies(res, { id: user.id, email: user.email }, deviceName, ipAddress);

    await this.prisma.auditEvent.create({
      data: {
        userId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'USER',
        entityId: user.id,
      },
    });

    return {
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
        preferences: user.preferences,
      },
    };
  }

  async refresh(
    refreshRaw: string | undefined,
    res: Response,
    deviceName?: string,
    ipAddress?: string,
  ) {
    if (!refreshRaw) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const refreshHash = this.hashToken(refreshRaw);
    const session = await this.prisma.userSession.findFirst({
      where: { refreshTokenHash: refreshHash },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!session) {
      this.clearCookies(res);
      throw new UnauthorizedException('Invalid refresh session');
    }

    // Reuse detection: revoked token presented again -> revoke entire session family
    if (session.revokedAt) {
      await this.prisma.userSession.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.prisma.auditEvent.create({
        data: {
          userId: session.userId,
          action: 'AUTH_REFRESH_REUSE_DETECTED',
          entityType: 'USER_SESSION',
          entityId: session.id,
        },
      });
      this.clearCookies(res);
      throw new UnauthorizedException('Session compromised; please sign in again');
    }

    if (session.expiresAt < new Date()) {
      await this.prisma.userSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      this.clearCookies(res);
      throw new UnauthorizedException('Refresh session expired');
    }

    await this.issueSessionCookies(
      res,
      session.user,
      deviceName,
      ipAddress,
      session.id,
    );

    return { data: { refreshed: true } };
  }

  async logout(userId: string, sessionId: string | undefined, res: Response) {
    if (sessionId) {
      await this.prisma.userSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    this.clearCookies(res);
    return { data: { loggedOut: true } };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        createdAt: true,
        preferences: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return { data: user };
  }

  async listSessions(userId: string, currentSessionId?: string) {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        ipAddress: true,
        lastActiveAt: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    return {
      data: sessions.map((s) => ({
        ...s,
        isCurrent: s.id === currentSessionId,
      })),
    };
  }

  async revokeSession(userId: string, targetSessionId: string) {
    const session = await this.prisma.userSession.findFirst({
      where: { id: targetSessionId, userId, revokedAt: null },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return { data: { revoked: true } };
  }

  async changePassword(userId: string, currentSessionId: string | undefined, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException();
    }
    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newHash = await argon2.hash(dto.newPassword, ARGON2_OPTS);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      });
      await tx.userSession.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
        },
        data: { revokedAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          userId,
          action: 'PASSWORD_CHANGED',
          entityType: 'USER',
          entityId: userId,
        },
      });
    });

    return { data: { updated: true } };
  }
}
