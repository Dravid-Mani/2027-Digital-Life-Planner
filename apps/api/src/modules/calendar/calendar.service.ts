import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { HabitFrequency } from '@prisma/client';
import { rrulestr } from 'rrule';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCalendarEventDto, UpdateCalendarEventDto } from './calendar.dto';

export type CalendarFeedItemType = 'event' | 'task' | 'milestone' | 'habit';

export interface CalendarFeedItem {
  id: string;
  sourceId: string;
  type: CalendarFeedItemType;
  title: string;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  colorToken: string;
  location?: string | null;
  description?: string | null;
  status?: string;
  priority?: string;
  goalId?: string | null;
  completed?: boolean;
  isRecurring?: boolean;
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async getFeed(
    userId: string,
    fromStr: string,
    toStr: string,
    typesParam?: string,
  ): Promise<{ data: CalendarFeedItem[] }> {
    const from = new Date(fromStr);
    const to = new Date(toStr);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
      throw new BadRequestException('Invalid from/to date range');
    }

    const requestedTypes = new Set<CalendarFeedItemType>(
      (typesParam
        ? typesParam.split(',').map((t) => t.trim().toLowerCase())
        : ['event', 'task', 'milestone', 'habit']
      ).filter((t): t is CalendarFeedItemType =>
        ['event', 'task', 'milestone', 'habit'].includes(t),
      ),
    );

    const [events, tasks, milestones, habits] = await Promise.all([
      requestedTypes.has('event')
        ? this.prisma.calendarEvent.findMany({
            where: {
              userId,
              deletedAt: null,
              OR: [
                { startAt: { lte: to }, endAt: { gte: from } },
                { recurrenceRule: { not: null }, startAt: { lte: to } },
              ],
            },
            orderBy: { startAt: 'asc' },
          })
        : Promise.resolve([]),
      requestedTypes.has('task')
        ? this.prisma.task.findMany({
            where: {
              userId,
              deletedAt: null,
              OR: [
                { dueDate: { gte: from, lte: to } },
                { scheduledStart: { gte: from, lte: to } },
              ],
            },
            orderBy: { dueDate: 'asc' },
          })
        : Promise.resolve([]),
      requestedTypes.has('milestone')
        ? this.prisma.goalMilestone.findMany({
            where: {
              userId,
              targetDate: { gte: from, lte: to },
              goal: { deletedAt: null },
            },
            include: {
              goal: { select: { id: true, title: true, colorToken: true } },
            },
          })
        : Promise.resolve([]),
      requestedTypes.has('habit')
        ? this.prisma.habit.findMany({
            where: { userId, isArchived: false },
            include: {
              logs: {
                where: { logDate: { gte: from, lte: to } },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const feed: CalendarFeedItem[] = [];

    for (const ev of events) {
      const durationMs = Math.max(0, ev.endAt.getTime() - ev.startAt.getTime());
      const exceptions = new Set<string>(
        Array.isArray(ev.recurrenceExceptions)
          ? (ev.recurrenceExceptions as string[])
          : [],
      );

      if (ev.recurrenceRule) {
        try {
          const rule = rrulestr(ev.recurrenceRule, { dtstart: ev.startAt });
          const occurrences = rule.between(from, to, true);
          for (const occ of occurrences) {
            const key = toDateKey(occ);
            if (exceptions.has(key)) continue;
            const occEnd = new Date(occ.getTime() + durationMs);
            feed.push({
              id: `event:${ev.id}:${key}`,
              sourceId: ev.id,
              type: 'event',
              title: ev.title,
              startAt: occ.toISOString(),
              endAt: occEnd.toISOString(),
              isAllDay: ev.isAllDay,
              colorToken: ev.colorToken,
              location: ev.location,
              description: ev.description,
              goalId: ev.goalId,
              isRecurring: true,
            });
          }
        } catch {
          // Fallback to base event if RRULE string cannot be parsed
          if (ev.startAt <= to && ev.endAt >= from) {
            feed.push({
              id: `event:${ev.id}`,
              sourceId: ev.id,
              type: 'event',
              title: ev.title,
              startAt: ev.startAt.toISOString(),
              endAt: ev.endAt.toISOString(),
              isAllDay: ev.isAllDay,
              colorToken: ev.colorToken,
              location: ev.location,
              description: ev.description,
              goalId: ev.goalId,
              isRecurring: false,
            });
          }
        }
      } else {
        feed.push({
          id: `event:${ev.id}`,
          sourceId: ev.id,
          type: 'event',
          title: ev.title,
          startAt: ev.startAt.toISOString(),
          endAt: ev.endAt.toISOString(),
          isAllDay: ev.isAllDay,
          colorToken: ev.colorToken,
          location: ev.location,
          description: ev.description,
          goalId: ev.goalId,
          isRecurring: false,
        });
      }
    }

    for (const task of tasks) {
      const start = task.scheduledStart || task.dueDate;
      if (!start) continue;
      const end =
        task.scheduledEnd ||
        (task.scheduledStart
          ? new Date(task.scheduledStart.getTime() + 60 * 60 * 1000)
          : start);
      feed.push({
        id: `task:${task.id}`,
        sourceId: task.id,
        type: 'task',
        title: task.title,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        isAllDay: !task.scheduledStart,
        colorToken: 'sunshine',
        status: task.status,
        priority: task.priority,
        goalId: task.goalId,
      });
    }

    for (const ms of milestones) {
      if (!ms.targetDate) continue;
      feed.push({
        id: `milestone:${ms.id}`,
        sourceId: ms.id,
        type: 'milestone',
        title: `${ms.goal.title}: ${ms.title}`,
        startAt: ms.targetDate.toISOString(),
        endAt: ms.targetDate.toISOString(),
        isAllDay: true,
        colorToken: ms.goal.colorToken || 'coral-pink',
        completed: ms.isCompleted,
        goalId: ms.goalId,
      });
    }

    // Project habits across each day in [from, to] (capped at 62 days to keep range bounded)
    const dayStart = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    const dayEnd = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
    const maxDays = 62;
    let dayCount = 0;

    for (
      let cursor = new Date(dayStart);
      cursor <= dayEnd && dayCount < maxDays;
      cursor.setUTCDate(cursor.getUTCDate() + 1), dayCount += 1
    ) {
      const dateKey = toDateKey(cursor);
      const dow = cursor.getUTCDay(); // 0=Sun..6=Sat

      for (const habit of habits) {
        const scheduled =
          habit.frequency === HabitFrequency.DAILY ||
          habit.frequency === HabitFrequency.X_PER_WEEK ||
          (habit.frequency === HabitFrequency.WEEKDAYS && dow >= 1 && dow <= 5) ||
          (habit.frequency === HabitFrequency.CUSTOM_DAYS &&
            habit.targetDaysOfWeek.includes(dow));

        if (!scheduled) continue;

        const log = habit.logs.find((l) => toDateKey(l.logDate) === dateKey);
        feed.push({
          id: `habit:${habit.id}:${dateKey}`,
          sourceId: habit.id,
          type: 'habit',
          title: habit.name,
          startAt: `${dateKey}T00:00:00.000Z`,
          endAt: `${dateKey}T23:59:59.000Z`,
          isAllDay: true,
          colorToken: habit.colorToken,
          completed: Boolean(log?.completed),
        });
      }
    }

    feed.sort((a, b) => a.startAt.localeCompare(b.startAt));
    return { data: feed };
  }

  async createEvent(userId: string, dto: CreateCalendarEventDto) {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    if (endAt < startAt) {
      throw new BadRequestException('endAt must be greater than or equal to startAt');
    }

    if (dto.goalId) {
      const goal = await this.prisma.goal.findFirst({
        where: { id: dto.goalId, userId, deletedAt: null },
      });
      if (!goal) {
        throw new NotFoundException('Linked goal not found');
      }
    }

    const event = await this.prisma.calendarEvent.create({
      data: {
        userId,
        goalId: dto.goalId || null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        location: dto.location?.trim() || null,
        startAt,
        endAt,
        isAllDay: dto.isAllDay ?? false,
        colorToken: dto.colorToken || 'sky-blue',
        recurrenceRule: dto.recurrenceRule?.trim() || null,
      },
    });

    return { data: event };
  }

  async updateEvent(userId: string, id: string, dto: UpdateCalendarEventDto) {
    const existing = await this.prisma.calendarEvent.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Calendar event not found');
    }

    const nextStart = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const nextEnd = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    if (nextEnd < nextStart) {
      throw new BadRequestException('endAt must be greater than or equal to startAt');
    }

    if (dto.goalId) {
      const goal = await this.prisma.goal.findFirst({
        where: { id: dto.goalId, userId, deletedAt: null },
      });
      if (!goal) {
        throw new NotFoundException('Linked goal not found');
      }
    }

    const updated = await this.prisma.calendarEvent.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.location !== undefined ? { location: dto.location?.trim() || null } : {}),
        ...(dto.startAt !== undefined ? { startAt: nextStart } : {}),
        ...(dto.endAt !== undefined ? { endAt: nextEnd } : {}),
        ...(dto.isAllDay !== undefined ? { isAllDay: dto.isAllDay } : {}),
        ...(dto.colorToken !== undefined ? { colorToken: dto.colorToken } : {}),
        ...(dto.recurrenceRule !== undefined ? { recurrenceRule: dto.recurrenceRule } : {}),
        ...(dto.recurrenceExceptions !== undefined
          ? { recurrenceExceptions: dto.recurrenceExceptions }
          : {}),
        ...(dto.goalId !== undefined ? { goalId: dto.goalId } : {}),
      },
    });

    return { data: updated };
  }

  async removeEvent(userId: string, id: string) {
    const existing = await this.prisma.calendarEvent.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Calendar event not found');
    }

    await this.prisma.calendarEvent.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { data: { deleted: true } };
  }
}
