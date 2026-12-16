import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskPriority, TaskStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BulkTaskActionDto,
  CreateSubtaskDto,
  CreateTaskCategoryDto,
  CreateTaskDto,
  UpdateSubtaskDto,
  UpdateTaskDto,
} from './tasks.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    query: {
      status?: TaskStatus;
      priority?: TaskPriority;
      goalId?: string;
      categoryId?: string;
      dueFrom?: string;
      dueTo?: string;
      isDailyPriority?: boolean;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));

    const where = {
      userId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.goalId ? { goalId: query.goalId } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.isDailyPriority !== undefined
        ? { isDailyPriority: query.isDailyPriority }
        : {}),
      ...(query.dueFrom || query.dueTo
        ? {
            dueDate: {
              ...(query.dueFrom ? { gte: new Date(query.dueFrom) } : {}),
              ...(query.dueTo ? { lte: new Date(query.dueTo) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' as const } },
              { notes: { contains: query.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          subtasks: { orderBy: { sortOrder: 'asc' } },
          category: true,
          goal: { select: { id: true, title: true, colorToken: true } },
        },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getById(userId: string, id: string) {
    const task = await this.prisma.task.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        subtasks: { orderBy: { sortOrder: 'asc' } },
        category: true,
        goal: { select: { id: true, title: true, colorToken: true } },
        reminders: true,
      },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    return { data: task };
  }

  async create(userId: string, dto: CreateTaskDto) {
    if (dto.goalId) {
      const goal = await this.prisma.goal.findFirst({
        where: { id: dto.goalId, userId, deletedAt: null },
      });
      if (!goal) {
        throw new NotFoundException('Linked goal not found');
      }
    }
    if (dto.categoryId) {
      const cat = await this.prisma.taskCategory.findFirst({
        where: { id: dto.categoryId, userId },
      });
      if (!cat) {
        throw new NotFoundException('Category not found');
      }
    }
    if (dto.categoryId) {
      const cat = await this.prisma.taskCategory.findFirst({
        where: { id: dto.categoryId, userId },
      });
      if (!cat) {
        throw new NotFoundException('Category not found');
      }
    }

    const status = dto.status || TaskStatus.TODO;
    const todayDateOnly = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const parsedStartDate = dto.startDate
      ? new Date(`${dto.startDate.slice(0, 10)}T00:00:00.000Z`)
      : todayDateOnly;

    const task = await this.prisma.task.create({
      data: {
        userId,
        goalId: dto.goalId || null,
        categoryId: dto.categoryId || null,
        title: dto.title.trim(),
        notes: dto.notes?.trim() || null,
        priority: dto.priority || TaskPriority.MEDIUM,
        status,
        isDailyPriority: dto.isDailyPriority ?? false,
        priorityDate: dto.priorityDate
          ? new Date(`${dto.priorityDate.slice(0, 10)}T00:00:00.000Z`)
          : null,
        startDate: parsedStartDate,
        dueDate: dto.dueDate
          ? new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`)
          : null,
        scheduledStart: dto.scheduledStart ? new Date(dto.scheduledStart) : null,
        scheduledEnd: dto.scheduledEnd ? new Date(dto.scheduledEnd) : null,
        recurrenceRule: dto.recurrenceRule || null,
        completedAt: status === TaskStatus.DONE ? new Date() : null,
        ...(dto.subtasks?.length
          ? {
              subtasks: {
                create: dto.subtasks.map((s, idx) => ({
                  userId,
                  title: s.title.trim(),
                  sortOrder: idx + 1,
                })),
              },
            }
          : {}),
      },
      include: {
        subtasks: { orderBy: { sortOrder: 'asc' } },
        category: true,
        goal: { select: { id: true, title: true, colorToken: true } },
      },
    });

    return { data: task };
  }

  async update(userId: string, id: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    if (dto.goalId) {
      const goal = await this.prisma.goal.findFirst({
        where: { id: dto.goalId, userId, deletedAt: null },
      });
      if (!goal) {
        throw new NotFoundException('Linked goal not found');
      }
    }
    if (dto.categoryId) {
      const cat = await this.prisma.taskCategory.findFirst({
        where: { id: dto.categoryId, userId },
      });
      if (!cat) {
        throw new NotFoundException('Category not found');
      }
    }

    let completedAtPatch: { completedAt: Date | null } | Record<string, never> = {};
    if (dto.status !== undefined) {
      if (dto.status === TaskStatus.DONE && existing.status !== TaskStatus.DONE) {
        completedAtPatch = { completedAt: new Date() };
      } else if (dto.status !== TaskStatus.DONE) {
        completedAtPatch = { completedAt: null };
      }
    }

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.goalId !== undefined ? { goalId: dto.goalId } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.isDailyPriority !== undefined ? { isDailyPriority: dto.isDailyPriority } : {}),
        ...(dto.priorityDate !== undefined
          ? { priorityDate: dto.priorityDate ? new Date(dto.priorityDate) : null }
          : {}),
        ...(dto.startDate !== undefined
          ? { startDate: dto.startDate ? new Date(dto.startDate) : null }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.scheduledStart !== undefined
          ? { scheduledStart: dto.scheduledStart ? new Date(dto.scheduledStart) : null }
          : {}),
        ...(dto.scheduledEnd !== undefined
          ? { scheduledEnd: dto.scheduledEnd ? new Date(dto.scheduledEnd) : null }
          : {}),
        ...(dto.recurrenceRule !== undefined ? { recurrenceRule: dto.recurrenceRule } : {}),
        ...completedAtPatch,
      },
      include: {
        subtasks: { orderBy: { sortOrder: 'asc' } },
        category: true,
        goal: { select: { id: true, title: true, colorToken: true } },
      },
    });

    return { data: updated };
  }

  async bulkUpdateStatus(userId: string, dto: BulkTaskActionDto) {
    const result = await this.prisma.task.updateMany({
      where: { id: { in: dto.ids }, userId, deletedAt: null },
      data: {
        status: dto.status,
        completedAt: dto.status === TaskStatus.DONE ? new Date() : null,
      },
    });
    return { data: { updatedCount: result.count } };
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.task.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Task not found');
    }
    await this.prisma.task.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { data: { deleted: true } };
  }

  async addSubtask(userId: string, taskId: string, dto: CreateSubtaskDto) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, userId, deletedAt: null },
      include: { subtasks: true },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const subtask = await this.prisma.subtask.create({
      data: {
        userId,
        taskId,
        title: dto.title.trim(),
        sortOrder: task.subtasks.length + 1,
      },
    });
    return { data: subtask };
  }

  async updateSubtask(
    userId: string,
    taskId: string,
    subtaskId: string,
    dto: UpdateSubtaskDto,
  ) {
    const subtask = await this.prisma.subtask.findFirst({
      where: { id: subtaskId, taskId, userId },
    });
    if (!subtask) {
      throw new NotFoundException('Subtask not found');
    }

    const updated = await this.prisma.subtask.update({
      where: { id: subtaskId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.isCompleted !== undefined ? { isCompleted: dto.isCompleted } : {}),
      },
    });
    return { data: updated };
  }

  async removeSubtask(userId: string, taskId: string, subtaskId: string) {
    const subtask = await this.prisma.subtask.findFirst({
      where: { id: subtaskId, taskId, userId },
    });
    if (!subtask) {
      throw new NotFoundException('Subtask not found');
    }
    await this.prisma.subtask.delete({ where: { id: subtaskId } });
    return { data: { deleted: true } };
  }

  async listCategories(userId: string) {
    const categories = await this.prisma.taskCategory.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    });
    return { data: categories };
  }

  async createCategory(userId: string, dto: CreateTaskCategoryDto) {
    const category = await this.prisma.taskCategory.create({
      data: {
        userId,
        name: dto.name.trim(),
        colorToken: dto.colorToken || 'sky-blue',
      },
    });
    return { data: category };
  }
}
