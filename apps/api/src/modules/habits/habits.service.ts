import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateHabitDto, ToggleHabitLogDto, UpdateHabitDto } from './habits.dto';

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function calculateStreaks(completedDates: string[], referenceDateKey: string): {
  currentStreak: number;
  bestStreak: number;
} {
  if (completedDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const dateSet = new Set(completedDates);
  const sorted = Array.from(dateSet).sort();

  // Best streak across sorted dates
  let best = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const key of sorted) {
    const ms = Date.parse(`${key}T00:00:00Z`);
    if (prevMs !== null && ms - prevMs === 86400000) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevMs = ms;
  }

  // Current streak ending at referenceDate or yesterday
  let cursorMs = Date.parse(`${referenceDateKey}T00:00:00Z`);
  if (!dateSet.has(referenceDateKey)) {
    cursorMs -= 86400000;
  }

  let current = 0;
  while (dateSet.has(toDateKey(new Date(cursorMs)))) {
    current += 1;
    cursorMs -= 86400000;
  }

  return { currentStreak: current, bestStreak: best };
}

@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, dateStr?: string, monthStr?: string) {
    const refDate = dateStr ? new Date(`${dateStr}T00:00:00Z`) : new Date();
    const refKey = toDateKey(refDate);

    // Default month window for heatmap/monthly report
    const monthPrefix = monthStr || refKey.slice(0, 7);
    const [yearNum, monthNum] = monthPrefix.split('-').map(Number);
    const monthStart = new Date(Date.UTC(yearNum, monthNum - 1, 1));
    const monthEnd = new Date(Date.UTC(yearNum, monthNum, 0));

    const habits = await this.prisma.habit.findMany({
      where: { userId, isArchived: false },
      include: {
        logs: {
          orderBy: { logDate: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const daysInMonth = monthEnd.getUTCDate();

    return {
      data: habits.map((h) => {
        const completedKeys = h.logs.filter((l) => l.completed).map((l) => toDateKey(l.logDate));
        const { currentStreak, bestStreak } = calculateStreaks(completedKeys, refKey);
        const monthLogs = h.logs.filter(
          (l) => l.completed && l.logDate >= monthStart && l.logDate <= monthEnd,
        );
        const completionRateMonth = Math.round((monthLogs.length / daysInMonth) * 100);

        return {
          ...h,
          completedToday: completedKeys.includes(refKey),
          currentStreak,
          bestStreak,
          completionRateMonth,
          completedDatesInMonth: monthLogs.map((l) => toDateKey(l.logDate)),
          missedDaysCount: Math.max(0, daysInMonth - monthLogs.length),
        };
      }),
    };
  }

  async create(userId: string, dto: CreateHabitDto) {
    const habit = await this.prisma.habit.create({
      data: {
        userId,
        name: dto.name.trim(),
        icon: dto.icon || 'sparkles',
        colorToken: dto.colorToken || 'mint-green',
        frequency: dto.frequency,
        targetDaysOfWeek: dto.targetDaysOfWeek || [],
        targetPerWeek: dto.targetPerWeek ?? null,
        reminderTime: dto.reminderTime || null,
        notes: dto.notes?.trim() || null,
      },
    });
    return { data: habit };
  }

  async update(userId: string, id: string, dto: UpdateHabitDto) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundException('Habit not found');
    }

    const updated = await this.prisma.habit.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
        ...(dto.colorToken !== undefined ? { colorToken: dto.colorToken } : {}),
        ...(dto.frequency !== undefined ? { frequency: dto.frequency } : {}),
        ...(dto.targetDaysOfWeek !== undefined ? { targetDaysOfWeek: dto.targetDaysOfWeek } : {}),
        ...(dto.targetPerWeek !== undefined ? { targetPerWeek: dto.targetPerWeek } : {}),
        ...(dto.reminderTime !== undefined ? { reminderTime: dto.reminderTime } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
      },
    });
    return { data: updated };
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundException('Habit not found');
    }
    await this.prisma.habit.delete({ where: { id } });
    return { data: { deleted: true } };
  }

  async toggleLog(userId: string, habitId: string, dateStr: string, dto: ToggleHabitLogDto) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestException('Date must be YYYY-MM-DD');
    }

    const habit = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!habit) {
      throw new NotFoundException('Habit not found');
    }

    const logDate = new Date(`${dateStr}T00:00:00Z`);

    const log = await this.prisma.habitLog.upsert({
      where: { habitId_logDate: { habitId, logDate } },
      create: {
        userId,
        habitId,
        logDate,
        completed: dto.completed,
        note: dto.note?.trim() || null,
      },
      update: {
        completed: dto.completed,
        ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
      },
    });

    return { data: log };
  }
}
