/**
 * OPTIONAL DEMO SEED SCRIPT — Digital Life Planner 2027
 * -------------------------------------------------------
 * Purpose: Populates a realistic demo account for technical interview walkthroughs.
 * Never run automatically in production; invoke explicitly via `npm run db:seed`.
 */
import { PrismaClient, TaskPriority, TaskStatus, GoalCategory, GoalStatus, HabitFrequency, AccountType, TransactionType, BudgetPeriod, MoodType } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'claire@lifeplanner2027.demo';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('Demo user already exists, skipping seed.');
    return;
  }

  const passwordHash = await argon2.hash('PlannerDemo#2027!', {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const user = await prisma.user.create({
    data: {
      email: demoEmail,
      passwordHash,
      fullName: 'Claire Bennett',
      preferences: {
        create: {
          timezone: 'Asia/Kolkata',
          currencyCode: 'INR',
          locale: 'en-IN',
          weekStartsOn: 0,
          dailyFocusLimit: 3,
        },
      },
    },
  });

  // Goals & Milestones
  const goalSavings = await prisma.goal.create({
    data: {
      userId: user.id,
      title: 'Emergency Savings Fund',
      description: 'Build 6 months of core living expenses in liquid savings.',
      category: GoalCategory.FINANCE,
      status: GoalStatus.IN_PROGRESS,
      targetYear: 2027,
      targetQuarter: 4,
      targetMonth: 12,
      metricUnit: 'INR',
      targetValue: 500000,
      currentValue: 390000,
      colorToken: 'mint-green',
      milestones: {
        create: [
          { userId: user.id, title: 'Reach ₹2,00,000 baseline', isCompleted: true, sortOrder: 1 },
          { userId: user.id, title: 'Automate monthly ₹25,000 transfer', isCompleted: true, sortOrder: 2 },
          { userId: user.id, title: 'Hit ₹5,00,000 full reserve', isCompleted: false, sortOrder: 3 },
        ],
      },
    },
  });

  const goalBooks = await prisma.goal.create({
    data: {
      userId: user.id,
      title: 'Read 24 Books in 2027',
      category: GoalCategory.LEARNING,
      status: GoalStatus.IN_PROGRESS,
      targetYear: 2027,
      targetQuarter: 1,
      metricUnit: 'books',
      targetValue: 24,
      currentValue: 4,
      colorToken: 'sky-blue',
    },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Tasks (including goal-linked tasks!)
  await prisma.task.createMany({
    data: [
      {
        userId: user.id,
        title: 'Morning walk & hydration',
        priority: TaskPriority.HIGH,
        status: TaskStatus.DONE,
        isDailyPriority: true,
        priorityDate: today,
        dueDate: today,
        completedAt: new Date(),
      },
      {
        userId: user.id,
        goalId: goalBooks.id,
        title: 'Finalize 2027 Q1 reading list',
        priority: TaskPriority.HIGH,
        status: TaskStatus.TODO,
        isDailyPriority: true,
        priorityDate: today,
        dueDate: today,
      },
      {
        userId: user.id,
        goalId: goalSavings.id,
        title: 'Review monthly SIP & budget allocation',
        priority: TaskPriority.MEDIUM,
        status: TaskStatus.TODO,
        isDailyPriority: true,
        priorityDate: today,
        dueDate: today,
      },
    ],
  });

  // Calendar Events
  const event1Start = new Date(today);
  event1Start.setHours(9, 30, 0, 0);
  const event1End = new Date(today);
  event1End.setHours(10, 30, 0, 0);

  const event2Start = new Date(today);
  event2Start.setHours(17, 30, 0, 0);
  const event2End = new Date(today);
  event2End.setHours(18, 30, 0, 0);

  await prisma.calendarEvent.createMany({
    data: [
      {
        userId: user.id,
        title: 'Design Review with Studio',
        location: 'Video Call',
        startAt: event1Start,
        endAt: event1End,
        colorToken: 'electric-violet',
      },
      {
        userId: user.id,
        title: 'Pilates Reformer Class',
        location: 'Calm Studio',
        startAt: event2Start,
        endAt: event2End,
        colorToken: 'coral-pink',
      },
    ],
  });

  // Habits + Logs
  const habitHydrate = await prisma.habit.create({
    data: {
      userId: user.id,
      name: 'Hydrate 2L',
      icon: 'droplets',
      colorToken: 'sky-blue',
      frequency: HabitFrequency.DAILY,
    },
  });
  const habitWalk = await prisma.habit.create({
    data: {
      userId: user.id,
      name: 'Walk 30m',
      icon: 'footprints',
      colorToken: 'mint-green',
      frequency: HabitFrequency.DAILY,
    },
  });
  await prisma.habit.create({
    data: {
      userId: user.id,
      name: 'Read 20m',
      icon: 'book-open',
      colorToken: 'electric-violet',
      frequency: HabitFrequency.DAILY,
    },
  });

  await prisma.habitLog.createMany({
    data: [
      { userId: user.id, habitId: habitHydrate.id, logDate: today, completed: true },
      { userId: user.id, habitId: habitWalk.id, logDate: today, completed: true },
    ],
  });

  // Financial Accounts, Transactions, Budgets, Savings
  const checking = await prisma.financialAccount.create({
    data: {
      userId: user.id,
      name: 'HDFC Primary Checking',
      type: AccountType.CHECKING,
      balance: 245000,
    },
  });
  await prisma.financialAccount.create({
    data: {
      userId: user.id,
      name: 'Emergency Reserve Savings',
      type: AccountType.SAVINGS,
      balance: 390000,
    },
  });

  await prisma.financialTransaction.createMany({
    data: [
      {
        userId: user.id,
        accountId: checking.id,
        type: TransactionType.INCOME,
        category: 'Salary',
        amount: 250000,
        transactionDate: today,
        description: 'Monthly salary credit',
      },
      {
        userId: user.id,
        accountId: checking.id,
        type: TransactionType.EXPENSE,
        category: 'Housing',
        amount: 45000,
        transactionDate: today,
        description: 'Apartment rent',
      },
      {
        userId: user.id,
        accountId: checking.id,
        type: TransactionType.EXPENSE,
        category: 'Groceries & Dining',
        amount: 18500,
        transactionDate: today,
        description: 'Weekly fresh groceries',
      },
    ],
  });

  await prisma.budget.createMany({
    data: [
      {
        userId: user.id,
        category: 'Housing',
        period: BudgetPeriod.MONTHLY,
        year: today.getFullYear(),
        month: today.getMonth() + 1,
        limitAmount: 50000,
      },
      {
        userId: user.id,
        category: 'Groceries & Dining',
        period: BudgetPeriod.MONTHLY,
        year: today.getFullYear(),
        month: today.getMonth() + 1,
        limitAmount: 25000,
      },
    ],
  });

  await prisma.savingsGoal.create({
    data: {
      userId: user.id,
      linkedGoalId: goalSavings.id,
      name: 'Emergency Savings Fund',
      isEmergencyFund: true,
      targetAmount: 500000,
      currentAmount: 390000,
    },
  });

  // Notes, Journal, Planner Review
  await prisma.note.create({
    data: {
      userId: user.id,
      title: 'Quick Scratchpad',
      content: '- Pick up linen notebook refills\n- 2027 word of the year: Steadiness',
      tags: ['2027', 'ideas'],
      isPinned: true,
      isQuickScratchpad: true,
    },
  });

  await prisma.journalEntry.create({
    data: {
      userId: user.id,
      entryDate: today,
      mood: MoodType.GOOD,
      gratitude: 'Quiet morning walk and clear priorities.',
      reflection: 'Focused deep work before checking messages made a huge difference.',
      isPrivate: true,
    },
  });

  const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  await prisma.plannerReview.create({
    data: {
      userId: user.id,
      scopeType: 'MONTH',
      periodKey: monthKey,
      focusStatement: 'Simplify commitments, finalize 2027 annual goals, and protect quiet screen-free mornings.',
      reflectionText: 'Strong momentum on savings and daily walks.',
    },
  });

  console.log(`Seeded demo account: ${demoEmail}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
