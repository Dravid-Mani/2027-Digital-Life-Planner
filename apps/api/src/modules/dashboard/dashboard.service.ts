import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CalendarService } from '../calendar/calendar.service';
import { FinanceService } from '../finance/finance.service';
import { GoalsService } from '../goals/goals.service';
import { HabitsService } from '../habits/habits.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly goalsService: GoalsService,
    private readonly habitsService: HabitsService,
    private readonly financeService: FinanceService,
    private readonly calendarService: CalendarService,
  ) {}

  async getDashboard(userId: string, dateStr?: string) {
    const targetDate = dateStr ? new Date(`${dateStr}T00:00:00Z`) : new Date();
    const dateKey = targetDate.toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);
    const year = Number(dateKey.slice(0, 4));
    const month = Number(dateKey.slice(5, 7));

    const dayStart = new Date(`${dateKey}T00:00:00.000Z`);
    const upcomingEnd = new Date(dayStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      priorityTasks,
      upcomingFeed,
      habitsRes,
      monthlyReview,
      quickNote,
      financeRes,
      goalsRes,
    ] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { isDailyPriority: true, priorityDate: dayStart },
            { isDailyPriority: true, priorityDate: null },
            { dueDate: dayStart },
          ],
        },
        include: {
          goal: { select: { id: true, title: true, colorToken: true } },
          subtasks: { orderBy: { sortOrder: 'asc' } },
        },
        orderBy: [{ status: 'asc' }, { isDailyPriority: 'desc' }, { priority: 'desc' }],
        take: 10,
      }),
      this.calendarService.getFeed(
        userId,
        dayStart.toISOString(),
        upcomingEnd.toISOString(),
        'event',
      ),
      this.habitsService.list(userId, dateKey, monthKey),
      this.prisma.plannerReview.findUnique({
        where: {
          userId_scopeType_periodKey: {
            userId,
            scopeType: 'MONTH',
            periodKey: monthKey,
          },
        },
      }),
      this.prisma.note.findFirst({
        where: { userId, deletedAt: null, isQuickScratchpad: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.financeService.getSummary(userId, year, month),
      this.goalsService.list(userId, {}),
    ]);

    const completedPriorities = priorityTasks.filter(
      (t) => t.status === TaskStatus.DONE,
    ).length;

    const activeGoals = goalsRes.data
      .filter((g) => g.status !== 'ARCHIVED')
      .slice(0, 6);

    return {
      data: {
        date: dateKey,
        todayPriorities: {
          items: priorityTasks,
          completedCount: completedPriorities,
          totalCount: priorityTasks.length,
        },
        upcomingEvents: upcomingFeed.data.slice(0, 6),
        habitToggles: habitsRes.data,
        habitStreaks: habitsRes.data.map((h) => ({
          id: h.id,
          name: h.name,
          colorToken: h.colorToken,
          currentStreak: h.currentStreak,
          bestStreak: h.bestStreak,
        })),
        monthlyFocus: {
          periodKey: monthKey,
          focusStatement: monthlyReview?.focusStatement || null,
          budgetRemaining: financeRes.data.budgetRemaining,
        },
        quickNote,
        financialSnapshot: financeRes.data,
        goalsProgress: activeGoals,
      },
    };
  }

  async globalSearch(userId: string, q: string, limit = 20) {
    const query = q.trim();
    if (!query) {
      return {
        data: {
          tasks: [],
          events: [],
          goals: [],
          notes: [],
          journalEntries: [],
        },
      };
    }

    const perBucket = Math.max(1, Math.min(20, Math.ceil(limit / 3)));

    const [tasks, events, goals, notes, journalEntries] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { notes: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, status: true, priority: true, dueDate: true },
        take: perBucket,
      }),
      this.prisma.calendarEvent.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, startAt: true, endAt: true, location: true },
        take: perBucket,
      }),
      this.prisma.goal.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, category: true, status: true },
        take: perBucket,
      }),
      this.prisma.note.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { content: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, isPinned: true, updatedAt: true },
        take: perBucket,
      }),
      this.prisma.journalEntry.findMany({
        where: {
          userId,
          deletedAt: null,
          OR: [
            { gratitude: { contains: query, mode: 'insensitive' } },
            { reflection: { contains: query, mode: 'insensitive' } },
          ],
        },
        select: { id: true, entryDate: true, mood: true, isPrivate: true },
        take: perBucket,
      }),
    ]);

    return {
      data: {
        tasks,
        events,
        goals,
        notes,
        journalEntries,
      },
    };
  }

  async listNotifications(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return {
      data: {
        unreadCount,
        items,
      },
    };
  }

  async markNotificationRead(userId: string, id: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    const updated = await this.prisma.notification.update({
      where: { id },
      data: { readAt: existing.readAt || new Date() },
    });
    return { data: updated };
  }
}
