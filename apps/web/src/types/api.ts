export interface UserPreference {
  id: string;
  userId: string;
  timezone: string;
  currencyCode: string;
  locale: string;
  weekStartsOn: number;
  dailyFocusLimit: number;
  dashboardLayout?: Record<string, unknown> | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  createdAt: string;
  preferences?: UserPreference | null;
}

export interface UserSession {
  id: string;
  deviceName?: string | null;
  ipAddress?: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED';

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
}

export interface TaskCategory {
  id: string;
  name: string;
  colorToken: string;
}

export interface Task {
  id: string;
  goalId?: string | null;
  categoryId?: string | null;
  title: string;
  notes?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  isDailyPriority: boolean;
  priorityDate?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  recurrenceRule?: string | null;
  completedAt?: string | null;
  subtasks?: Subtask[];
  category?: TaskCategory | null;
  goal?: { id: string; title: string; colorToken?: string | null } | null;
}

export type GoalCategory =
  | 'CAREER'
  | 'HEALTH'
  | 'FINANCE'
  | 'LEARNING'
  | 'PERSONAL'
  | 'RELATIONSHIPS'
  | 'OTHER';
export type GoalStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'PAUSED'
  | 'ARCHIVED';

export interface GoalMilestone {
  id: string;
  goalId: string;
  title: string;
  targetDate?: string | null;
  isCompleted: boolean;
  sortOrder: number;
}

export interface Goal {
  id: string;
  title: string;
  description?: string | null;
  category: GoalCategory;
  status: GoalStatus;
  targetYear: number;
  targetQuarter?: number | null;
  targetMonth?: number | null;
  deadline?: string | null;
  metricUnit?: string | null;
  targetValue?: number | null;
  currentValue: number;
  colorToken?: string | null;
  progressPercent: number;
  progressMode?: 'TARGET' | 'MILESTONES' | 'TASKS' | 'STATUS';
  milestones: GoalMilestone[];
  tasks: Array<Pick<Task, 'id' | 'title' | 'status' | 'priority' | 'dueDate'>>;
}

export type HabitFrequency = 'DAILY' | 'WEEKDAYS' | 'CUSTOM_DAYS' | 'X_PER_WEEK';

export interface Habit {
  id: string;
  name: string;
  icon?: string | null;
  colorToken: string;
  frequency: HabitFrequency;
  targetDaysOfWeek: number[];
  targetPerWeek?: number | null;
  reminderTime?: string | null;
  notes?: string | null;
  completedToday: boolean;
  currentStreak: number;
  bestStreak: number;
  completionRateMonth: number;
  completedDatesInMonth: string[];
  missedDaysCount: number;
}

export interface CalendarFeedItem {
  id: string;
  sourceId: string;
  type: 'event' | 'task' | 'milestone' | 'habit';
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

export type AccountType =
  | 'CASH'
  | 'CHECKING'
  | 'SAVINGS'
  | 'INVESTMENT'
  | 'CREDIT_CARD'
  | 'LOAN';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface FinancialAccount {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  interestRate?: number | null;
  isArchived: boolean;
}

export interface FinancialTransaction {
  id: string;
  accountId: string;
  type: TransactionType;
  category: string;
  amount: number;
  transactionDate: string;
  description?: string | null;
  account?: { id: string; name: string; type: AccountType };
}

export interface FinanceSummary {
  year: number;
  month: number | null;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRatePercent: number;
  totalBudgetLimit: number;
  budgetRemaining: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  categoryBreakdown: Array<{
    category: string;
    spent: number;
    limit: number | null;
    variance: number | null;
  }>;
}

export interface BudgetItem {
  id: string;
  category: string;
  period: 'MONTHLY' | 'ANNUAL';
  year: number;
  month?: number | null;
  limitAmount: number;
  actualSpent: number;
  remaining: number;
  percentUsed: number;
}

export interface SavingsGoal {
  id: string;
  linkedGoalId?: string | null;
  name: string;
  isEmergencyFund: boolean;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string | null;
  progressPercent?: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isQuickScratchpad: boolean;
  colorToken?: string | null;
  updatedAt: string;
}

export type MoodType = 'GREAT' | 'GOOD' | 'NEUTRAL' | 'LOW' | 'STRESSED';

export interface JournalEntry {
  id: string;
  entryDate: string;
  mood?: MoodType | null;
  gratitude?: string | null;
  reflection?: string | null;
  isPrivate: boolean;
  updatedAt: string;
}

export interface PlannerReview {
  id: string;
  scopeType: 'YEAR' | 'MONTH' | 'WEEK';
  periodKey: string;
  focusStatement?: string | null;
  reflectionText?: string | null;
  objectives?: string[] | null;
  travelPlans?: Array<{ title: string; date?: string }> | null;
}

export interface DashboardData {
  date: string;
  todayPriorities: {
    items: Task[];
    completedCount: number;
    totalCount: number;
  };
  upcomingEvents: CalendarFeedItem[];
  habitToggles: Habit[];
  habitStreaks: Array<{
    id: string;
    name: string;
    colorToken: string;
    currentStreak: number;
    bestStreak: number;
  }>;
  monthlyFocus: {
    periodKey: string;
    focusStatement: string | null;
    budgetRemaining: number;
  };
  quickNote: NoteItem | null;
  financialSnapshot: FinanceSummary;
  goalsProgress: Goal[];
}

export interface AnalyticsOverview {
  range: { from: string; to: string };
  productivity: {
    totalTasks: number;
    completedTasks: number;
    completionRatePercent: number;
    byPriority: Record<TaskPriority, number>;
    byStatus: Record<TaskStatus, number>;
    monthlySeries: Array<{ month: string; created: number; completed: number }>;
  };
  goals: {
    totalGoals: number;
    completedGoals: number;
    averageProgressPercent: number;
    items: Array<{
      id: string;
      title: string;
      category: GoalCategory;
      status: GoalStatus;
      progressPercent: number;
    }>;
  };
  habits: {
    totalHabits: number;
    averageConsistencyPercent: number;
    items: Array<{
      id: string;
      name: string;
      colorToken: string;
      completedCount: number;
      consistencyPercent: number;
      currentStreak: number;
      bestStreak: number;
    }>;
  };
  finance: {
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
    savingsRatePercent: number;
    monthlySeries: Array<{ month: string; income: number; expenses: number }>;
    categoryExpenses: Array<{ category: string; amount: number }>;
  };
  mood: {
    totalEntries: number;
    distribution: Record<MoodType, number>;
  };
}
