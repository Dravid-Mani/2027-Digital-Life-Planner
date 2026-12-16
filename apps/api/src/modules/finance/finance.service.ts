import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountType, BudgetPeriod, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAccountDto,
  CreateSavingsGoalDto,
  CreateTransactionDto,
  UpdateAccountDto,
  UpdateSavingsGoalDto,
  UpdateTransactionDto,
  UpsertBudgetDto,
} from './finance.dto';

const LIABILITY_TYPES = new Set<AccountType>([
  AccountType.CREDIT_CARD,
  AccountType.LOAN,
]);

export function toCents(value: unknown): number {
  return Math.round(Number(value || 0) * 100);
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function computeSignedDeltaCents(
  type: TransactionType,
  amountCents: number,
): number {
  if (type === TransactionType.INCOME) return amountCents;
  if (type === TransactionType.EXPENSE) return -amountCents;
  return 0;
}

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string, year: number, month?: number) {
    const startDate = month
      ? new Date(Date.UTC(year, month - 1, 1))
      : new Date(Date.UTC(year, 0, 1));
    const endDate = month
      ? new Date(Date.UTC(year, month, 0))
      : new Date(Date.UTC(year, 11, 31));

    const [transactions, accounts, budgets] = await Promise.all([
      this.prisma.financialTransaction.findMany({
        where: {
          userId,
          deletedAt: null,
          transactionDate: { gte: startDate, lte: endDate },
        },
      }),
      this.prisma.financialAccount.findMany({
        where: { userId, isArchived: false },
      }),
      this.prisma.budget.findMany({
        where: {
          userId,
          year,
          ...(month ? { period: BudgetPeriod.MONTHLY, month } : { period: BudgetPeriod.ANNUAL }),
        },
      }),
    ]);

    let incomeCents = 0;
    let expenseCents = 0;
    const categoryExpenseCents = new Map<string, number>();

    for (const tx of transactions) {
      const cents = toCents(tx.amount);
      if (tx.type === TransactionType.INCOME) {
        incomeCents += cents;
      } else if (tx.type === TransactionType.EXPENSE) {
        expenseCents += cents;
        categoryExpenseCents.set(
          tx.category,
          (categoryExpenseCents.get(tx.category) || 0) + cents,
        );
      }
    }

    const netSavingsCents = incomeCents - expenseCents;
    const savingsRatePercent =
      incomeCents > 0 ? Math.round((netSavingsCents / incomeCents) * 100) : 0;

    let assetsCents = 0;
    let liabilitiesCents = 0;
    for (const acc of accounts) {
      const balCents = toCents(acc.balance);
      if (LIABILITY_TYPES.has(acc.type)) {
        liabilitiesCents += Math.abs(balCents);
      } else {
        assetsCents += balCents;
      }
    }

    const totalBudgetCents = budgets.reduce((sum, b) => sum + toCents(b.limitAmount), 0);
    const budgetRemainingCents = totalBudgetCents - expenseCents;

    const budgetMap = new Map(budgets.map((b) => [b.category, toCents(b.limitAmount)]));
    const allCategories = new Set([
      ...categoryExpenseCents.keys(),
      ...budgetMap.keys(),
    ]);

    const categoryBreakdown = Array.from(allCategories).map((category) => {
      const spent = fromCents(categoryExpenseCents.get(category) || 0);
      const limit = budgetMap.has(category)
        ? fromCents(budgetMap.get(category)!)
        : null;
      return {
        category,
        spent,
        limit,
        variance: limit !== null ? Number((limit - spent).toFixed(2)) : null,
      };
    });

    return {
      data: {
        year,
        month: month ?? null,
        totalIncome: fromCents(incomeCents),
        totalExpenses: fromCents(expenseCents),
        netSavings: fromCents(netSavingsCents),
        savingsRatePercent,
        totalBudgetLimit: fromCents(totalBudgetCents),
        budgetRemaining: fromCents(budgetRemainingCents),
        totalAssets: fromCents(assetsCents),
        totalLiabilities: fromCents(liabilitiesCents),
        netWorth: fromCents(assetsCents - liabilitiesCents),
        categoryBreakdown,
      },
    };
  }

  async listAccounts(userId: string) {
    const accounts = await this.prisma.financialAccount.findMany({
      where: { userId },
      orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }],
    });
    return {
      data: accounts.map((a) => ({
        ...a,
        balance: Number(a.balance),
        interestRate: a.interestRate !== null ? Number(a.interestRate) : null,
      })),
    };
  }

  async createAccount(userId: string, dto: CreateAccountDto) {
    const account = await this.prisma.financialAccount.create({
      data: {
        userId,
        name: dto.name.trim(),
        type: dto.type,
        balance: dto.balance ?? 0,
        interestRate: dto.interestRate ?? null,
      },
    });
    return {
      data: {
        ...account,
        balance: Number(account.balance),
        interestRate: account.interestRate !== null ? Number(account.interestRate) : null,
      },
    };
  }

  async updateAccount(userId: string, id: string, dto: UpdateAccountDto) {
    const existing = await this.prisma.financialAccount.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }

    const updated = await this.prisma.financialAccount.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.interestRate !== undefined ? { interestRate: dto.interestRate } : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
      },
    });

    return {
      data: {
        ...updated,
        balance: Number(updated.balance),
        interestRate: updated.interestRate !== null ? Number(updated.interestRate) : null,
      },
    };
  }

  async listTransactions(
    userId: string,
    query: {
      from?: string;
      to?: string;
      type?: TransactionType;
      category?: string;
      accountId?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));

    const where = {
      userId,
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.accountId ? { accountId: query.accountId } : {}),
      ...(query.from || query.to
        ? {
            transactionDate: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.financialTransaction.findMany({
        where,
        include: {
          account: { select: { id: true, name: true, type: true } },
        },
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.financialTransaction.count({ where }),
    ]);

    return {
      data: items.map((t) => ({
        ...t,
        amount: Number(t.amount),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async createTransaction(userId: string, dto: CreateTransactionDto) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Transaction amount must be positive');
    }

    const txRecord = await this.prisma.$transaction(async (tx) => {
      const account = await tx.financialAccount.findFirst({
        where: { id: dto.accountId, userId },
      });
      if (!account) {
        throw new NotFoundException('Account not found');
      }

      const amountCents = toCents(dto.amount);
      const deltaCents = computeSignedDeltaCents(dto.type, amountCents);
      const nextBalance = fromCents(toCents(account.balance) + deltaCents);

      await tx.financialAccount.update({
        where: { id: account.id },
        data: { balance: nextBalance },
      });

      const created = await tx.financialTransaction.create({
        data: {
          userId,
          accountId: account.id,
          type: dto.type,
          category: dto.category.trim(),
          amount: fromCents(amountCents),
          transactionDate: new Date(dto.transactionDate),
          description: dto.description?.trim() || null,
        },
        include: {
          account: { select: { id: true, name: true, type: true } },
        },
      });

      return created;
    });

    return {
      data: {
        ...txRecord,
        amount: Number(txRecord.amount),
      },
    };
  }

  async updateTransaction(userId: string, id: string, dto: UpdateTransactionDto) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financialTransaction.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Transaction not found');
      }

      const nextAccountId = dto.accountId || existing.accountId;
      const nextType = dto.type || existing.type;
      const nextAmountCents =
        dto.amount !== undefined ? toCents(dto.amount) : toCents(existing.amount);

      const oldAccount = await tx.financialAccount.findFirst({
        where: { id: existing.accountId, userId },
      });
      if (!oldAccount) {
        throw new NotFoundException('Original account not found');
      }

      const oldDelta = computeSignedDeltaCents(existing.type, toCents(existing.amount));
      const newDelta = computeSignedDeltaCents(nextType, nextAmountCents);

      if (nextAccountId === existing.accountId) {
        const reconciled = fromCents(toCents(oldAccount.balance) - oldDelta + newDelta);
        await tx.financialAccount.update({
          where: { id: oldAccount.id },
          data: { balance: reconciled },
        });
      } else {
        const targetAccount = await tx.financialAccount.findFirst({
          where: { id: nextAccountId, userId },
        });
        if (!targetAccount) {
          throw new NotFoundException('Target account not found');
        }

        await tx.financialAccount.update({
          where: { id: oldAccount.id },
          data: { balance: fromCents(toCents(oldAccount.balance) - oldDelta) },
        });
        await tx.financialAccount.update({
          where: { id: targetAccount.id },
          data: { balance: fromCents(toCents(targetAccount.balance) + newDelta) },
        });
      }

      return tx.financialTransaction.update({
        where: { id },
        data: {
          accountId: nextAccountId,
          type: nextType,
          ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
          amount: fromCents(nextAmountCents),
          ...(dto.transactionDate !== undefined
            ? { transactionDate: new Date(dto.transactionDate) }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
        },
        include: {
          account: { select: { id: true, name: true, type: true } },
        },
      });
    });

    return {
      data: {
        ...updated,
        amount: Number(updated.amount),
      },
    };
  }

  async removeTransaction(userId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.financialTransaction.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Transaction not found');
      }

      const account = await tx.financialAccount.findFirst({
        where: { id: existing.accountId, userId },
      });
      if (account) {
        const oldDelta = computeSignedDeltaCents(existing.type, toCents(existing.amount));
        await tx.financialAccount.update({
          where: { id: account.id },
          data: { balance: fromCents(toCents(account.balance) - oldDelta) },
        });
      }

      await tx.financialTransaction.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await tx.auditEvent.create({
        data: {
          userId,
          action: 'FINANCE_TX_DELETED',
          entityType: 'FINANCIAL_TRANSACTION',
          entityId: id,
        },
      });
    });

    return { data: { deleted: true } };
  }

  async listBudgets(userId: string, year: number, month?: number) {
    const startDate = month
      ? new Date(Date.UTC(year, month - 1, 1))
      : new Date(Date.UTC(year, 0, 1));
    const endDate = month
      ? new Date(Date.UTC(year, month, 0))
      : new Date(Date.UTC(year, 11, 31));

    const [budgets, expenses] = await Promise.all([
      this.prisma.budget.findMany({
        where: {
          userId,
          year,
          ...(month ? { month } : {}),
        },
        orderBy: { category: 'asc' },
      }),
      this.prisma.financialTransaction.findMany({
        where: {
          userId,
          deletedAt: null,
          type: TransactionType.EXPENSE,
          transactionDate: { gte: startDate, lte: endDate },
        },
      }),
    ]);

    const spentByCat = new Map<string, number>();
    for (const exp of expenses) {
      spentByCat.set(exp.category, (spentByCat.get(exp.category) || 0) + toCents(exp.amount));
    }

    return {
      data: budgets.map((b) => {
        const limitCents = toCents(b.limitAmount);
        const spentCents = spentByCat.get(b.category) || 0;
        return {
          ...b,
          limitAmount: fromCents(limitCents),
          actualSpent: fromCents(spentCents),
          remaining: fromCents(limitCents - spentCents),
          percentUsed:
            limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : 0,
        };
      }),
    };
  }

  async upsertBudget(userId: string, dto: UpsertBudgetDto) {
    const period = dto.period || BudgetPeriod.MONTHLY;
    const month = period === BudgetPeriod.ANNUAL ? null : (dto.month ?? new Date().getMonth() + 1);
    const category = dto.category.trim();

    const budget = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.budget.findFirst({
        where: { userId, category, period, year: dto.year, month },
      });

      if (existing) {
        return tx.budget.update({
          where: { id: existing.id },
          data: { limitAmount: dto.limitAmount },
        });
      }

      return tx.budget.create({
        data: {
          userId,
          category,
          period,
          year: dto.year,
          month,
          limitAmount: dto.limitAmount,
        },
      });
    });

    return {
      data: {
        ...budget,
        limitAmount: Number(budget.limitAmount),
      },
    };
  }

  async listSavingsGoals(userId: string) {
    const goals = await this.prisma.savingsGoal.findMany({
      where: { userId },
      include: {
        linkedGoal: { select: { id: true, title: true } },
      },
      orderBy: [{ isEmergencyFund: 'desc' }, { createdAt: 'asc' }],
    });

    return {
      data: goals.map((g) => {
        const target = Number(g.targetAmount);
        const current = Number(g.currentAmount);
        return {
          ...g,
          targetAmount: target,
          currentAmount: current,
          progressPercent:
            target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0,
        };
      }),
    };
  }

  async createSavingsGoal(userId: string, dto: CreateSavingsGoalDto) {
    if (dto.linkedGoalId) {
      const linked = await this.prisma.goal.findFirst({
        where: { id: dto.linkedGoalId, userId, deletedAt: null },
      });
      if (!linked) {
        throw new NotFoundException('Linked goal not found');
      }
    }

    const goal = await this.prisma.savingsGoal.create({
      data: {
        userId,
        linkedGoalId: dto.linkedGoalId || null,
        name: dto.name.trim(),
        isEmergencyFund: dto.isEmergencyFund ?? false,
        targetAmount: dto.targetAmount,
        currentAmount: dto.currentAmount ?? 0,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
      },
    });

    return {
      data: {
        ...goal,
        targetAmount: Number(goal.targetAmount),
        currentAmount: Number(goal.currentAmount),
      },
    };
  }

  async updateSavingsGoal(userId: string, id: string, dto: UpdateSavingsGoalDto) {
    const existing = await this.prisma.savingsGoal.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Savings goal not found');
    }

    if (dto.linkedGoalId) {
      const linked = await this.prisma.goal.findFirst({
        where: { id: dto.linkedGoalId, userId, deletedAt: null },
      });
      if (!linked) {
        throw new NotFoundException('Linked goal not found');
      }
    }

    const updated = await this.prisma.savingsGoal.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.linkedGoalId !== undefined ? { linkedGoalId: dto.linkedGoalId } : {}),
        ...(dto.isEmergencyFund !== undefined
          ? { isEmergencyFund: dto.isEmergencyFund }
          : {}),
        ...(dto.targetAmount !== undefined ? { targetAmount: dto.targetAmount } : {}),
        ...(dto.currentAmount !== undefined ? { currentAmount: dto.currentAmount } : {}),
        ...(dto.targetDate !== undefined
          ? { targetDate: dto.targetDate ? new Date(dto.targetDate) : null }
          : {}),
      },
    });

    return {
      data: {
        ...updated,
        targetAmount: Number(updated.targetAmount),
        currentAmount: Number(updated.currentAmount),
      },
    };
  }
}
