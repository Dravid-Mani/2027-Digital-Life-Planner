import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UpsertPlannerReviewDto } from './planners.dto';

@Injectable()
export class PlannersService {
  constructor(private readonly prisma: PrismaService) {}

  async getReview(userId: string, scopeType: string, periodKey?: string) {
    if (periodKey) {
      const review = await this.prisma.plannerReview.findUnique({
        where: {
          userId_scopeType_periodKey: {
            userId,
            scopeType,
            periodKey,
          },
        },
      });
      return { data: review };
    }

    const reviews = await this.prisma.plannerReview.findMany({
      where: { userId, ...(scopeType ? { scopeType } : {}) },
      orderBy: { periodKey: 'asc' },
    });
    return { data: reviews };
  }

  async upsertReview(userId: string, dto: UpsertPlannerReviewDto) {
    const review = await this.prisma.plannerReview.upsert({
      where: {
        userId_scopeType_periodKey: {
          userId,
          scopeType: dto.scopeType,
          periodKey: dto.periodKey,
        },
      },
      create: {
        userId,
        scopeType: dto.scopeType,
        periodKey: dto.periodKey,
        focusStatement: dto.focusStatement?.trim() || null,
        reflectionText: dto.reflectionText?.trim() || null,
        ...(dto.objectives !== undefined
          ? { objectives: dto.objectives as Prisma.InputJsonValue }
          : {}),
        ...(dto.travelPlans !== undefined
          ? { travelPlans: dto.travelPlans as Prisma.InputJsonValue }
          : {}),
      },
      update: {
        ...(dto.focusStatement !== undefined
          ? { focusStatement: dto.focusStatement?.trim() || null }
          : {}),
        ...(dto.reflectionText !== undefined
          ? { reflectionText: dto.reflectionText?.trim() || null }
          : {}),
        ...(dto.objectives !== undefined
          ? { objectives: dto.objectives as Prisma.InputJsonValue }
          : {}),
        ...(dto.travelPlans !== undefined
          ? { travelPlans: dto.travelPlans as Prisma.InputJsonValue }
          : {}),
      },
    });

    return { data: review };
  }
}
