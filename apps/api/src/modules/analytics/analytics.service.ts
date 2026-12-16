import { BadRequestException, Injectable } from '@nestjs/common';
import { GoalStatus, MoodType, TaskPriority, TaskStatus, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { fromCents, toCents } from '../finance/finance.service';
import { computeGoalProgress } from '../goals/goals.service';
import { calculateStreaks } from '../habits/habits.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: string, fromStr?: string, toStr?: string) {
    const now = new Date();
    const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const defaultTo = new Date(Date.UTC(now.getUTCFullYear(), 11, 31, 23, 59, 59));

    const from = fromStr ? new Date(`${fromStr}T00:00:00Z`) : defaultFrom;
    const to = toStr ? new Date(`${toStr}T23:59:59Z`) : defaultTo;

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
      throw new BadRequestException('Invalid from/to date range');
    }

    const [tasks, goals, habits, transactions, journalEntries] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          userId,
          deletedAt: null,
          createdAt: { gte: from, lte: to },
        },
        select: {
          id: true,
          status: true,
          priority: true,
          createdAt: true,
          completedAt: true,
        },
      }),
      this.prisma.goal.findMany({
        where: { userId, deletedAt: null },
        include: {
          milestones: { select: { isCompleted: true } },
          tasks: { where: { deletedAt: null }, select: { status: true } },
        },
      }),
      this.prisma.habit.findMany({
        where: { userId, isArchived: false },
        include: {
          logs: {
            where: {
              logDate: { gte: from, lte: to },
              completed: true,
            },
          },
        },
      }),
      this.prisma.financialTransaction.findMany({
        where: {
          userId,
          deletedAt: null,
          transactionDate: { gte: from, lte: to },
        },
        orderBy: { transactionDate: 'asc' },
      }),
      this.prisma.journalEntry.findMany({
        where: {
          userId,
          deletedAt: null,
          entryDate: { gte: from, lte: to },
        },
        select: { mood: true, entryDate: true },
      }),
    ]);

    // Productivity
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === TaskStatus.DONE).length;
    const completionRatePercent =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const byPriority: Record<TaskPriority, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      URGENT: 0,
    };
    const byStatus: Record<TaskStatus, number> = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0,
      ARCHIVED: 0,
    };
    const monthlyTaskMap = new Map<string, { month: string; created: number; completed: number }>();

    for (const t of tasks) {
      byPriority[t.priority] += 1;
      byStatus[t.status] += 1;
      const mKey = t.createdAt.toISOString().slice(0, 7);
      const entry = monthlyTaskMap.get(mKey) || { month: mKey, created: 0, completed: 0 };
      entry.created += 1;
      if (t.status === TaskStatus.DONE) entry.completed += 1;
      monthlyTaskMap.set(mKey, entry);
    }

    // Goals
    const goalProgressList = goals.map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      status: g.status,
      progressPercent: computeGoalProgress(g),
    }));
    const completedGoals = goalProgressList.filter(
      (g) => g.status === GoalStatus.COMPLETED || g.progressPercent >= 100,
    ).length;
    const averageGoalProgress =
      goalProgressList.length > 0
        ? Math.round(
            goalProgressList.reduce((sum, g) => sum + g.progressPercent, 0) /
              goalProgressList.length,
          )
        : 0;

    // Habits
    const totalDays = Math.max(
      1,
      Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)),
    );
    const refKey = to.toISOString().slice(0, 10);
    const habitMetrics = habits.map((h) => {
      const keys = h.logs.map((l) => l.logDate.toISOString().slice(0, 10));
      const { currentStreak, bestStreak } = calculateStreaks(keys, refKey);
      const consistencyPercent = Math.min(100, Math.round((keys.length / totalDays) * 100));
      return {
        id: h.id,
        name: h.name,
        colorToken: h.colorToken,
        completedCount: keys.length,
        consistencyPercent,
        currentStreak,
        bestStreak,
      };
    });
    const averageHabitConsistency =
      habitMetrics.length > 0
        ? Math.round(
            habitMetrics.reduce((sum, h) => sum + h.consistencyPercent, 0) /
              habitMetrics.length,
          )
        : 0;

    // Finance
    let incomeCents = 0;
    let expenseCents = 0;
    const monthlyCashFlow = new Map<
      string,
      { month: string; incomeCents: number; expenseCents: number }
    >();
    const categoryExpenseMap = new Map<string, number>();

    for (const tx of transactions) {
      const cents = toCents(tx.amount);
      const mKey = tx.transactionDate.toISOString().slice(0, 7);
      const bucket = monthlyCashFlow.get(mKey) || {
        month: mKey,
        incomeCents: 0,
        expenseCents: 0,
      };

      if (tx.type === TransactionType.INCOME) {
        incomeCents += cents;
        bucket.incomeCents += cents;
      } else if (tx.type === TransactionType.EXPENSE) {
        expenseCents += cents;
        bucket.expenseCents += cents;
        categoryExpenseMap.set(
          tx.category,
          (categoryExpenseMap.get(tx.category) || 0) + cents,
        );
      }

      monthlyCashFlow.set(mKey, bucket);
    }

    const netSavingsCents = incomeCents - expenseCents;
    const savingsRatePercent =
      incomeCents > 0 ? Math.round((netSavingsCents / incomeCents) * 100) : 0;

    // Mood distribution
    const moodDistribution: Record<MoodType, number> = {
      GREAT: 0,
      GOOD: 0,
      NEUTRAL: 0,
      LOW: 0,
      STRESSED: 0,
    };
    for (const j of journalEntries) {
      if (j.mood) {
        moodDistribution[j.mood] += 1;
      }
    }

    return {
      data: {
        range: {
          from: from.toISOString().slice(0, 10),
          to: to.toISOString().slice(0, 10),
        },
        productivity: {
          totalTasks,
          completedTasks,
          completionRatePercent,
          byPriority,
          byStatus,
          monthlySeries: Array.from(monthlyTaskMap.values()).sort((a, b) =>
            a.month.localeCompare(b.month),
          ),
        },
        goals: {
          totalGoals: goalProgressList.length,
          completedGoals,
          averageProgressPercent: averageGoalProgress,
          items: goalProgressList,
        },
        habits: {
          totalHabits: habitMetrics.length,
          averageConsistencyPercent: averageHabitConsistency,
          items: habitMetrics,
        },
        finance: {
          totalIncome: fromCents(incomeCents),
          totalExpenses: fromCents(expenseCents),
          netSavings: fromCents(netSavingsCents),
          savingsRatePercent,
          monthlySeries: Array.from(monthlyCashFlow.values())
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((m) => ({
              month: m.month,
              income: fromCents(m.incomeCents),
              expenses: fromCents(m.expenseCents),
            })),
          categoryExpenses: Array.from(categoryExpenseMap.entries()).map(
            ([category, cents]) => ({
              category,
              amount: fromCents(cents),
            }),
          ),
        },
        mood: {
          totalEntries: journalEntries.length,
          distribution: moodDistribution,
        },
      },
    };
  }
}
