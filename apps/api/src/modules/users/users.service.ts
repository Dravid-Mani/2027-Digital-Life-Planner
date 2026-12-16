import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import {
  DeleteAccountDto,
  UpdatePreferencesDto,
  UpdateProfileDto,
} from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl.trim() || null } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        preferences: true,
      },
    });
    return { data: updated };
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    const prefs = await this.prisma.userPreference.upsert({
      where: { userId },
      create: {
        userId,
        timezone: dto.timezone || 'Asia/Kolkata',
        currencyCode: dto.currencyCode?.toUpperCase() || 'INR',
        locale: dto.locale || 'en-IN',
        weekStartsOn: dto.weekStartsOn ?? 0,
        dailyFocusLimit: dto.dailyFocusLimit ?? 3,
        ...(dto.dashboardLayout ? { dashboardLayout: dto.dashboardLayout as Prisma.InputJsonValue } : {}),
      },
      update: {
        ...(dto.timezone !== undefined ? { timezone: dto.timezone } : {}),
        ...(dto.currencyCode !== undefined ? { currencyCode: dto.currencyCode.toUpperCase() } : {}),
        ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
        ...(dto.weekStartsOn !== undefined ? { weekStartsOn: dto.weekStartsOn } : {}),
        ...(dto.dailyFocusLimit !== undefined ? { dailyFocusLimit: dto.dailyFocusLimit } : {}),
        ...(dto.dashboardLayout !== undefined
          ? { dashboardLayout: dto.dashboardLayout as Prisma.InputJsonValue }
          : {}),
      },
    });
    return { data: prefs };
  }

  async exportUserData(userId: string) {
    const [
      profile,
      goals,
      tasks,
      habits,
      calendarEvents,
      financialAccounts,
      financialTransactions,
      budgets,
      savingsGoals,
      notes,
      journalEntries,
      plannerReviews,
    ] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, fullName: true, createdAt: true, preferences: true },
      }),
      this.prisma.goal.findMany({ where: { userId, deletedAt: null }, include: { milestones: true } }),
      this.prisma.task.findMany({ where: { userId, deletedAt: null }, include: { subtasks: true } }),
      this.prisma.habit.findMany({ where: { userId }, include: { logs: true } }),
      this.prisma.calendarEvent.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.financialAccount.findMany({ where: { userId } }),
      this.prisma.financialTransaction.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.budget.findMany({ where: { userId } }),
      this.prisma.savingsGoal.findMany({ where: { userId } }),
      this.prisma.note.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.journalEntry.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.plannerReview.findMany({ where: { userId } }),
    ]);

    await this.prisma.auditEvent.create({
      data: {
        userId,
        action: 'ACCOUNT_EXPORTED',
        entityType: 'USER',
        entityId: userId,
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      application: 'Digital Life Planner 2027 — Life Edition',
      profile,
      goals,
      tasks,
      habits,
      calendarEvents,
      financialAccounts,
      financialTransactions,
      budgets,
      savingsGoals,
      notes,
      journalEntries,
      plannerReviews,
    };
  }

  async deleteAccount(userId: string, dto: DeleteAccountDto, res: Response) {
    if (dto.confirmation !== 'DELETE') {
      throw new BadRequestException('Please type DELETE to confirm account deletion');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException();
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Password verification failed');
    }

    await this.prisma.user.delete({ where: { id: userId } });
    this.authService.clearCookies(res);
    return { data: { deleted: true } };
  }
}
