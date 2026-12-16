import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import { formatTimeShort, toDateKey } from '@/lib/date';
import type { CalendarFeedItem, DashboardData } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

const PLANNER_INDEX = [
  { label: 'Calendar', to: '/calendar', bg: 'bg-[#38BDF8]/18 text-[#172033]' },
  { label: 'Weekly', to: '/planner/weekly', bg: 'bg-[#34D399]/18 text-[#172033]' },
  { label: 'Daily', to: '/planner/daily', bg: 'bg-[#FBBF24]/25 text-[#172033]' },
  { label: 'To-Do', to: '/tasks', bg: 'bg-[#6D28D9]/12 text-[#6D28D9]' },
  { label: 'Goals', to: '/goals', bg: 'bg-[#F472B6]/20 text-[#172033]' },
  { label: 'Habits', to: '/habits', bg: 'bg-[#34D399]/20 text-[#172033]' },
  { label: 'Finance', to: '/finance', bg: 'bg-[#38BDF8]/18 text-[#172033]' },
  { label: 'Notes', to: '/notes', bg: 'bg-[#F472B6]/18 text-[#172033]' },
];

export function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const today = React.useMemo(() => new Date(), []);
  const dateKey = toDateKey(today);

  const currency = user?.preferences?.currencyCode || 'INR';
  const locale = user?.preferences?.locale || 'en-IN';

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', dateKey],
    queryFn: () =>
      api.get<{ data: DashboardData }>(`/dashboard?date=${dateKey}`).then((r) => r.data),
  });

  const [selectedDateKey, setSelectedDateKey] = React.useState(dateKey);
  const [quickNoteText, setQuickNoteText] = React.useState('');
  const [savingNote, setSavingNote] = React.useState(false);

  React.useEffect(() => {
    if (data?.quickNote?.content !== undefined) {
      setQuickNoteText(data.quickNote.content);
    }
  }, [data?.quickNote?.content]);

  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'DONE' ? 'TODO' : 'DONE';
    try {
      await api.patch(`/tasks/${taskId}`, { status: nextStatus });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['goals'] }),
      ]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleToggleHabit = async (habitId: string, completedToday: boolean) => {
    try {
      await api.put(`/habits/${habitId}/logs/${dateKey}`, {
        completed: !completedToday,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['habits'] }),
      ]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update habit', 'error');
    }
  };

  const handleSaveQuickNote = async () => {
    setSavingNote(true);
    try {
      if (data?.quickNote?.id) {
        await api.patch(`/notes/${data.quickNote.id}`, { content: quickNoteText });
      } else {
        await api.post('/notes', {
          title: 'Quick Scratchpad',
          content: quickNoteText || ' ',
          isQuickScratchpad: true,
          isPinned: true,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notify('Quick note saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save note', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  // Mini Calendar days
  const monthStart = startOfMonth(today);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = addDays(endOfMonth(today), 6 - endOfMonth(today).getDay());
  const miniDays = eachDayOfInterval({
    start: gridStart,
    end: gridEnd,
  }).slice(0, 35);

  const { data: monthFeed } = useQuery({
    queryKey: ['calendar', 'feed', 'dashboard-mini', format(today, 'yyyy-MM')],
    queryFn: () =>
      api
        .get<{ data: CalendarFeedItem[] }>(
          `/calendar/feed?from=${encodeURIComponent(gridStart.toISOString())}&to=${encodeURIComponent(addDays(gridEnd, 1).toISOString())}`,
        )
        .then((r) => r.data),
  });

  const eventsByDate = React.useMemo(() => {
    const map = new Map<string, CalendarFeedItem[]>();
    for (const item of monthFeed || []) {
      const key = toDateKey(new Date(item.startAt));
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [monthFeed]);

  const selectedDayItems = eventsByDate.get(selectedDateKey) || [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorBanner
        message={error instanceof Error ? error.message : 'Failed to load dashboard'}
        onRetry={() => refetch()}
      />
    );
  }

  const donutData = [
    { name: 'Expenses', value: Math.max(0, data.financialSnapshot.totalExpenses), color: '#F472B6' },
    { name: 'Net Savings', value: Math.max(0, data.financialSnapshot.netSavings), color: '#34D399' },
  ];
  const hasFinanceData =
    data.financialSnapshot.totalIncome > 0 || data.financialSnapshot.totalExpenses > 0;

  return (
    <div className="space-y-6">
      {/* Hero Spread */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="relative overflow-hidden bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFF] to-[#EDE9FE]/70 lg:col-span-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-[#6D28D9]/12 via-[#38BDF8]/15 to-[#34D399]/12 blur-2xl"
          />
          <div className="relative z-10 flex h-full flex-col justify-between gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="violet">
                <Sparkles className="h-3 w-3" /> 2027 Digital Life Planner
              </Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBBF24]/50 bg-[#FBBF24]/20 px-3 py-1 font-script-accent text-base font-semibold text-[#172033]">
                <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
                Life Edition
              </span>
            </div>
            <div>
              <h1 className="font-serif-editorial text-3xl font-bold tracking-tight text-[#172033] sm:text-4xl">
                Plan it. Live it. Achieve it.
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#64748B]">
                Your single source of truth across priorities, calendar events, goals, habits, and finances.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {PLANNER_INDEX.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`tile-3d rounded-xl border border-slate-200/70 px-3 py-1.5 text-xs font-semibold shadow-xs ${item.bg}`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </Card>

        {/* Mini Calendar */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#38BDF8]" />
              <span>{format(today, 'MMMM yyyy')}</span>
            </CardTitle>
            <Link
              to="/planner/monthly"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Monthly
            </Link>
          </CardHeader>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#64748B]">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={i} className="py-1">
                {d}
              </div>
            ))}
            {miniDays.map((day) => {
              const key = toDateKey(day);
              const isToday = isSameDay(day, today);
              const isSelected = key === selectedDateKey;
              const inMonth = day.getMonth() === today.getMonth();
              const dayItems = eventsByDate.get(key) || [];
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setSelectedDateKey(key)}
                  aria-label={`${format(day, 'd MMMM yyyy')}${dayItems.length ? `, ${dayItems.length} scheduled` : ''}`}
                  aria-pressed={isSelected}
                  className={`tabular-nums relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#6D28D9] font-bold text-white shadow-sm'
                      : isToday
                        ? 'bg-[#6D28D9]/15 font-bold text-[#6D28D9]'
                        : inMonth
                          ? 'text-[#172033] hover:bg-slate-100'
                          : 'text-slate-300'
                  }`}
                >
                  <span>{day.getDate()}</span>
                  {dayItems.length > 0 && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {dayItems.slice(0, 3).map((ev, idx) => (
                        <span
                          key={ev.id + idx}
                          className={`h-1 w-1 rounded-full ${
                            isSelected
                              ? 'bg-white'
                              : ev.type === 'event'
                                ? 'bg-[#38BDF8]'
                                : ev.type === 'milestone'
                                  ? 'bg-[#F472B6]'
                                  : 'bg-[#FBBF24]'
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 border-t border-slate-100 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
              <span>{selectedDateKey === dateKey ? 'Today' : selectedDateKey}</span>
              <Link to="/calendar" className="text-[#6D28D9] hover:underline">
                Open Calendar
              </Link>
            </div>
            {selectedDayItems.length === 0 ? (
              <p className="text-xs text-[#64748B]">No events on this date.</p>
            ) : (
              <div className="space-y-1">
                {selectedDayItems.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1 text-xs"
                  >
                    <span className="truncate font-medium text-[#172033]">{ev.title}</span>
                    <span className="tabular-nums shrink-0 text-[11px] text-[#64748B]">
                      {ev.isAllDay ? 'All day' : formatTimeShort(ev.startAt)}
                    </span>
                  </div>
                ))}
                {selectedDayItems.length > 3 && (
                  <p className="text-[11px] text-[#64748B]">
                    +{selectedDayItems.length - 3} more
                  </p>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Priorities + Upcoming Events */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
              <span>Today&apos;s Priorities</span>
            </CardTitle>
            <span className="tabular-nums text-xs font-semibold text-[#64748B]">
              {data.todayPriorities.completedCount} / {data.todayPriorities.totalCount} done
            </span>
          </CardHeader>
          {data.todayPriorities.items.length === 0 ? (
            <EmptyState
              title="No priorities pinned for today"
              description="Pin tasks as daily priorities or assign today as their due date."
              actionLabel="Go to Tasks"
              onAction={() => (window.location.href = '/tasks')}
            />
          ) : (
            <div className="space-y-2">
              {data.todayPriorities.items.map((task) => {
                const done = task.status === 'DONE';
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleToggleTask(task.id, task.status)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-left transition-colors hover:bg-slate-100/80 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34D399]" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-[#64748B]" />
                      )}
                      <span
                        className={`truncate text-sm font-medium ${
                          done ? 'text-[#64748B] line-through' : 'text-[#172033]'
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <Badge
                      tone={
                        task.priority === 'URGENT' || task.priority === 'HIGH'
                          ? 'sunshine'
                          : 'slate'
                      }
                    >
                      {task.priority}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
              <span>Upcoming Events</span>
            </CardTitle>
            <Link
              to="/calendar"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Open Calendar
            </Link>
          </CardHeader>
          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="Clear schedule ahead"
              description="No upcoming calendar events in the next 7 days."
            />
          ) : (
            <div className="space-y-2.5">
              {data.upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172033]">
                      {ev.title}
                    </p>
                    <p className="tabular-nums mt-0.5 text-xs text-[#64748B]">
                      {ev.isAllDay ? 'All day' : formatTimeShort(ev.startAt)}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </div>
                  <Badge tone="sky">Event</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* All 6 Approved Widgets */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. Habit Toggles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
              <span>Habit Toggles</span>
            </CardTitle>
            <Link to="/habits" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              All Habits
            </Link>
          </CardHeader>
          {data.habitToggles.length === 0 ? (
            <p className="text-sm text-[#64748B]">No active habits yet.</p>
          ) : (
            <div className="space-y-2">
              {data.habitToggles.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={h.completedToday}
                  onClick={() => handleToggleHabit(h.id, h.completedToday)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-sm font-medium transition-all cursor-pointer ${
                    h.completedToday
                      ? 'border-[#34D399]/40 bg-[#34D399]/15 text-[#172033]'
                      : 'border-slate-200 bg-white text-[#172033] hover:bg-slate-50'
                  }`}
                >
                  <span>{h.name}</span>
                  <span className="text-xs font-semibold text-[#64748B]">
                    {h.completedToday ? 'Done' : 'Tap'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* 2. Monthly Focus */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#6D28D9]" />
              <span>Monthly Focus</span>
            </CardTitle>
            <Badge tone="violet">{data.monthlyFocus.periodKey}</Badge>
          </CardHeader>
          <p className="text-sm leading-relaxed text-[#172033]">
            {data.monthlyFocus.focusStatement ||
              'Set your monthly focus statement in the Monthly Planner to anchor your priorities.'}
          </p>
          <div className="mt-4 rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-[#64748B]">Monthly Budget Remaining</p>
            <p className="tabular-nums mt-0.5 text-lg font-bold text-[#172033]">
              {formatCurrency(data.monthlyFocus.budgetRemaining, currency, locale)}
            </p>
          </div>
        </Card>

        {/* 3. Quick Notes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F472B6]" />
              <span>Quick Notes</span>
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSaveQuickNote}
              disabled={savingNote}
            >
              {savingNote ? 'Saving…' : 'Save'}
            </Button>
          </CardHeader>
          <Textarea
            rows={5}
            value={quickNoteText}
            onChange={(e) => setQuickNoteText(e.target.value)}
            placeholder="Jot down quick thoughts, ideas, or reminders…"
          />
        </Card>

        {/* 4. Habit Streaks */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#FBBF24]" />
              <span>Habit Streaks</span>
            </CardTitle>
          </CardHeader>
          {data.habitStreaks.length === 0 ? (
            <p className="text-sm text-[#64748B]">Start logging habits to build streaks.</p>
          ) : (
            <div className="space-y-2.5">
              {data.habitStreaks.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-[#172033]">{s.name}</span>
                  <div className="tabular-nums flex items-center gap-2 text-xs">
                    <Badge tone="mint">{s.currentStreak}d current</Badge>
                    <span className="text-[#64748B]">Best {s.bestStreak}d</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 5. Financial Snapshot */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#34D399]" />
              <span>Financial Snapshot</span>
            </CardTitle>
            <Link to="/finance" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              Details
            </Link>
          </CardHeader>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="text-[#64748B]">Income</span>
              <p className="tabular-nums mt-0.5 font-bold text-[#172033]">
                {formatCurrency(data.financialSnapshot.totalIncome, currency, locale)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="text-[#64748B]">Expenses</span>
              <p className="tabular-nums mt-0.5 font-bold text-[#172033]">
                {formatCurrency(data.financialSnapshot.totalExpenses, currency, locale)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="text-[#64748B]">Savings</span>
              <p className="tabular-nums mt-0.5 font-bold text-[#172033]">
                {formatCurrency(data.financialSnapshot.netSavings, currency, locale)}
              </p>
            </div>
            <div className="rounded-xl bg-[#34D399]/15 p-2.5">
              <span className="text-[#172033]">% Saved</span>
              <p className="tabular-nums mt-0.5 font-bold text-[#172033]">
                {data.financialSnapshot.savingsRatePercent}%
              </p>
            </div>
          </div>
          {hasFinanceData && (
            <div className="mt-3 h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={32}
                    outerRadius={50}
                    paddingAngle={3}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => formatCurrency(Number(val), currency, locale)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* 6. Goals Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#F472B6]" />
              <span>Goals Progress</span>
            </CardTitle>
            <Link to="/goals" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              All Goals
            </Link>
          </CardHeader>
          {data.goalsProgress.length === 0 ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-[#64748B]">No 2027 goals created yet.</p>
              <Link to="/goals">
                <Button size="sm" variant="outline">
                  <Plus className="h-3.5 w-3.5" /> Add Goal
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {data.goalsProgress.map((goal) => (
                <div key={goal.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[#172033]">
                      {goal.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {goal.targetQuarter && (
                        <Badge tone="coral">Q{goal.targetQuarter}</Badge>
                      )}
                      <span className="tabular-nums font-semibold text-[#64748B]">
                        {goal.progressPercent}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#F472B6] transition-all"
                      style={{ width: `${goal.progressPercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
