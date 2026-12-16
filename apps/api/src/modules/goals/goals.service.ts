import { Injectable, NotFoundException } from '@nestjs/common';
import { GoalCategory, GoalStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateGoalDto,
  CreateMilestoneDto,
  UpdateGoalDto,
  UpdateMilestoneDto,
} from './goals.dto';

export type GoalProgressMode = 'TARGET' | 'MILESTONES' | 'TASKS' | 'STATUS';

export function computeGoalProgressDetails(goal: {
  status: GoalStatus;
  targetValue: unknown;
  currentValue: unknown;
  milestones: Array<{ isCompleted: boolean }>;
  tasks: Array<{ status: TaskStatus }>;
}): { progressPercent: number; progressMode: GoalProgressMode } {
  const target = goal.targetValue !== null && goal.targetValue !== undefined ? Number(goal.targetValue) : 0;
  const current = Number(goal.currentValue || 0);

  if (target > 0) {
    return {
      progressPercent: Math.min(100, Math.max(0, Math.round((current / target) * 100))),
      progressMode: 'TARGET',
    };
  }

  if (goal.milestones.length > 0) {
    const doneMilestones = goal.milestones.filter((m) => m.isCompleted).length;
    return {
      progressPercent: Math.round((doneMilestones / goal.milestones.length) * 100),
      progressMode: 'MILESTONES',
    };
  }

  if (goal.tasks.length > 0) {
    const doneTasks = goal.tasks.filter((t) => t.status === TaskStatus.DONE).length;
    return {
      progressPercent: Math.round((doneTasks / goal.tasks.length) * 100),
      progressMode: 'TASKS',
    };
  }

  return {
    progressPercent: goal.status === GoalStatus.COMPLETED ? 100 : 0,
    progressMode: 'STATUS',
  };
}

export function computeGoalProgress(goal: {
  status: GoalStatus;
  targetValue: unknown;
  currentValue: unknown;
  milestones: Array<{ isCompleted: boolean }>;
  tasks: Array<{ status: TaskStatus }>;
}): number {
  return computeGoalProgressDetails(goal).progressPercent;
}

@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    filters: {
      year?: number;
      quarter?: number;
      month?: number;
      category?: GoalCategory;
      status?: GoalStatus;
    },
  ) {
    const goals = await this.prisma.goal.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(filters.year ? { targetYear: filters.year } : {}),
        ...(filters.quarter ? { targetQuarter: filters.quarter } : {}),
        ...(filters.month ? { targetMonth: filters.month } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      include: {
        milestones: { orderBy: { sortOrder: 'asc' } },
        tasks: {
          where: { deletedAt: null },
          select: { id: true, title: true, status: true, priority: true, dueDate: true },
        },
      },
      orderBy: [{ status: 'asc' }, { targetQuarter: 'asc' }, { createdAt: 'desc' }],
    });

    return {
      data: goals.map((g) => {
        const { progressPercent, progressMode } = computeGoalProgressDetails(g);
        return {
          ...g,
          targetValue: g.targetValue !== null ? Number(g.targetValue) : null,
          currentValue: Number(g.currentValue),
          progressPercent,
          progressMode,
        };
      }),
    };
  }

  async getById(userId: string, id: string) {
    const goal = await this.prisma.goal.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        milestones: { orderBy: { sortOrder: 'asc' } },
        tasks: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    return {
      data: {
        ...goal,
        targetValue: goal.targetValue !== null ? Number(goal.targetValue) : null,
        currentValue: Number(goal.currentValue),
        ...computeGoalProgressDetails(goal),
      },
    };
  }

  async create(userId: string, dto: CreateGoalDto) {
    const goal = await this.prisma.goal.create({
      data: {
        userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        category: dto.category || GoalCategory.PERSONAL,
        status: dto.status || GoalStatus.IN_PROGRESS,
        targetYear: dto.targetYear ?? 2027,
        targetQuarter: dto.targetQuarter ?? null,
        targetMonth: dto.targetMonth ?? null,
        deadline: dto.deadline ? new Date(dto.deadline) : null,
        metricUnit: dto.metricUnit?.trim() || null,
        targetValue: dto.targetValue ?? null,
        currentValue: dto.currentValue ?? 0,
        colorToken: dto.colorToken || 'coral-pink',
        ...(dto.milestones?.length
          ? {
              milestones: {
                create: dto.milestones.map((m, idx) => ({
                  userId,
                  title: m.title.trim(),
                  targetDate: m.targetDate ? new Date(m.targetDate) : null,
                  sortOrder: idx + 1,
                })),
              },
            }
          : {}),
      },
      include: {
        milestones: { orderBy: { sortOrder: 'asc' } },
        tasks: { where: { deletedAt: null }, select: { id: true, status: true } },
      },
    });

    return {
      data: {
        ...goal,
        targetValue: goal.targetValue !== null ? Number(goal.targetValue) : null,
        currentValue: Number(goal.currentValue),
        ...computeGoalProgressDetails(goal),
      },
    };
  }

  async update(userId: string, id: string, dto: UpdateGoalDto) {
    const existing = await this.prisma.goal.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Goal not found');
    }

    const updated = await this.prisma.goal.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.targetYear !== undefined ? { targetYear: dto.targetYear } : {}),
        ...(dto.targetQuarter !== undefined ? { targetQuarter: dto.targetQuarter } : {}),
        ...(dto.targetMonth !== undefined ? { targetMonth: dto.targetMonth } : {}),
        ...(dto.deadline !== undefined
          ? { deadline: dto.deadline ? new Date(dto.deadline) : null }
          : {}),
        ...(dto.metricUnit !== undefined ? { metricUnit: dto.metricUnit } : {}),
        ...(dto.targetValue !== undefined ? { targetValue: dto.targetValue } : {}),
        ...(dto.currentValue !== undefined ? { currentValue: dto.currentValue } : {}),
        ...(dto.colorToken !== undefined ? { colorToken: dto.colorToken } : {}),
      },
      include: {
        milestones: { orderBy: { sortOrder: 'asc' } },
        tasks: { where: { deletedAt: null }, select: { id: true, status: true } },
      },
    });

    return {
      data: {
        ...updated,
        targetValue: updated.targetValue !== null ? Number(updated.targetValue) : null,
        currentValue: Number(updated.currentValue),
        ...computeGoalProgressDetails(updated),
      },
    };
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.goal.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Goal not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { goalId: id, userId },
        data: { goalId: null },
      });
      await tx.goal.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });

    return { data: { deleted: true } };
  }

  async addMilestone(userId: string, goalId: string, dto: CreateMilestoneDto) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId, deletedAt: null },
      include: { milestones: true },
    });
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    const milestone = await this.prisma.goalMilestone.create({
      data: {
        userId,
        goalId,
        title: dto.title.trim(),
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
        sortOrder: goal.milestones.length + 1,
      },
    });

    return { data: milestone };
  }

  async updateMilestone(
    userId: string,
    goalId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
  ) {
    const milestone = await this.prisma.goalMilestone.findFirst({
      where: { id: milestoneId, goalId, userId },
    });
    if (!milestone) {
      throw new NotFoundException('Milestone not found');
    }

    const updated = await this.prisma.goalMilestone.update({
      where: { id: milestoneId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.targetDate !== undefined
          ? { targetDate: dto.targetDate ? new Date(dto.targetDate) : null }
          : {}),
        ...(dto.isCompleted !== undefined
          ? {
              isCompleted: dto.isCompleted,
              completedAt: dto.isCompleted ? new Date() : null,
            }
          : {}),
      },
    });

    return { data: updated };
  }

  async removeMilestone(userId: string, goalId: string, milestoneId: string) {
    const milestone = await this.prisma.goalMilestone.findFirst({
      where: { id: milestoneId, goalId, userId },
    });
    if (!milestone) {
      throw new NotFoundException('Milestone not found');
    }
    await this.prisma.goalMilestone.delete({ where: { id: milestoneId } });
    return { data: { deleted: true } };
  }
}
