import * as React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addMonths,
  differenceInMinutes,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, ListFilter, Target } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import { formatDisplayDate, formatTimeShort, toDateKey } from '@/lib/date';
import type { CalendarFeedItem, FinanceSummary, Goal, Habit, PlannerReview } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

type MonthlyTab = 'calendar' | 'list' | 'agenda' | 'goals';

function formatDuration(startIso: string, endIso: string, isAllDay: boolean): string {
  if (isAllDay) return 'All day';
  const mins = Math.max(0, differenceInMinutes(new Date(endIso), new Date(startIso)));
  if (mins === 0) return 'Scheduled';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function MonthlyPlannerPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [searchParams] = useSearchParams();

  const initialDate = React.useMemo(() => {
    const y = Number(searchParams.get('year'));
    const m = Number(searchParams.get('month'));
    if (y >= 2020 && y <= 2035 && m >= 1 && m <= 12) {
      return new Date(y, m - 1, 1);
    }
    return new Date();
  }, [searchParams]);

  const [cursor, setCursor] = React.useState<Date>(initialDate);
  const [tab, setTab] = React.useState<MonthlyTab>('calendar');
  const [listFilter, setListFilter] = React.useState<'all' | 'event' | 'task' | 'milestone'>('all');

  React.useEffect(() => {
    setCursor(initialDate);
  }, [initialDate]);

  const monthKey = format(cursor, 'yyyy-MM');
  const year = cursor.getFullYear();
  const month = cursor.getMonth() + 1;
  const quarter = Math.ceil(month / 3);
  const currency = user?.preferences?.currencyCode || 'INR';
  const locale = user?.preferences?.locale || 'en-IN';

  const start = startOfWeek(startOfMonth(cursor));
  const end = endOfWeek(endOfMonth(cursor));

  const { data: feed, isLoading, error, refetch } = useQuery({
    queryKey: ['calendar', 'feed', 'monthly', monthKey],
    queryFn: () =>
      api
        .get<{ data: CalendarFeedItem[] }>(
          `/calendar/feed?from=${encodeURIComponent(start.toISOString())}&to=${encodeURIComponent(end.toISOString())}`,
        )
        .then((r) => r.data),
  });

  const { data: review } = useQuery({
    queryKey: ['planners', 'MONTH', monthKey],
    queryFn: () =>
      api
        .get<{ data: PlannerReview | null }>(`/planners/reviews?scope=MONTH&periodKey=${monthKey}`)
        .then((r) => r.data),
  });

  const { data: yearlyReview } = useQuery({
    queryKey: ['planners', 'YEAR', String(year)],
    queryFn: () =>
      api
        .get<{ data: PlannerReview | null }>(`/planners/reviews?scope=YEAR&periodKey=${year}`)
        .then((r) => r.data),
  });

  const { data: goals } = useQuery({
    queryKey: ['goals', year, month],
    queryFn: () => api.get<{ data: Goal[] }>(`/goals?year=${year}`).then((r) => r.data),
  });

  const { data: finance } = useQuery({
    queryKey: ['finance', 'summary', year, month],
    queryFn: () =>
      api
        .get<{ data: FinanceSummary }>(`/finance/summary?year=${year}&month=${month}`)
        .then((r) => r.data),
  });

  const { data: habits } = useQuery({
    queryKey: ['habits', monthKey],
    queryFn: () =>
      api.get<{ data: Habit[] }>(`/habits?month=${monthKey}`).then((r) => r.data),
  });

  const [focusStatement, setFocusStatement] = React.useState('');
  const [reflectionText, setReflectionText] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setFocusStatement(review?.focusStatement || '');
    setReflectionText(review?.reflectionText || '');
  }, [review]);

  const handleSaveReview = async () => {
    setSaving(true);
    try {
      await api.put('/planners/reviews', {
        scopeType: 'MONTH',
        periodKey: monthKey,
        focusStatement,
        reflectionText,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['planners', 'MONTH', monthKey] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      notify('Monthly focus & reflection saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const days = eachDayOfInterval({ start, end });
  const items = React.useMemo(() => feed || [], [feed]);

  const filteredListItems = React.useMemo(() => {
    return items
      .filter((i) => (listFilter === 'all' ? true : i.type === listFilter))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [items, listFilter]);

  const agendaGroups = React.useMemo(() => {
    const groups = new Map<string, CalendarFeedItem[]>();
    const sorted = [...items].sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    );
    for (const item of sorted) {
      const key = toDateKey(new Date(item.startAt));
      const existing = groups.get(key) || [];
      existing.push(item);
      groups.set(key, existing);
    }
    return Array.from(groups.entries());
  }, [items]);

  const yearlyObjectivesForMonth = React.useMemo(() => {
    if (!Array.isArray(yearlyReview?.objectives)) return [];
    return yearlyReview.objectives
      .map((obj) => {
        if (typeof obj === 'string') return { text: obj, month: null };
        if (obj && typeof obj === 'object' && 'text' in obj) {
          const typed = obj as { text?: unknown; month?: unknown };
          return {
            text: String(typed.text || ''),
            month: typeof typed.month === 'number' ? typed.month : null,
          };
        }
        return null;
      })
      .filter(
        (obj): obj is { text: string; month: number | null } =>
          Boolean(obj && obj.text.trim() && (obj.month === null || obj.month === month)),
      );
  }, [yearlyReview?.objectives, month]);

  const relevantGoals = React.useMemo(() => {
    return (goals || []).filter(
      (g) =>
        g.targetMonth === month ||
        (!g.targetMonth && g.targetQuarter === quarter) ||
        (!g.targetMonth && !g.targetQuarter),
    );
  }, [goals, month, quarter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Monthly Planner — {format(cursor, 'MMMM yyyy')}
          </h1>
          <p className="text-sm text-[#64748B]">
            Switch between Calendar, List, Agenda, and Goals views for this month.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => subMonths(c, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor(new Date())}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addMonths(c, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* View Switcher: Calendar | List | Agenda | Goals */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Monthly planner view">
        {(['calendar', 'list', 'agenda', 'goals'] as MonthlyTab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold capitalize transition-colors cursor-pointer ${
              tab === t
                ? 'bg-[#6D28D9] text-white shadow-sm'
                : 'bg-white text-[#64748B] hover:bg-slate-100'
            }`}
          >
            {t} View
          </button>
        ))}
      </div>

      {/* Main View */}
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner message="Failed to load monthly planner" onRetry={() => refetch()} />
      ) : tab === 'calendar' ? (
        <Card interactive={false} className="overflow-x-auto p-3">
          <div className="grid min-w-[600px] grid-cols-7 border-b border-slate-100 pb-2 text-center text-xs font-semibold text-[#64748B]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid min-w-[600px] grid-cols-7 gap-1 pt-2">
            {days.map((day) => {
              const key = toDateKey(day);
              const dayItems = items.filter((i) => toDateKey(new Date(i.startAt)) === key);
              const inMonth = day.getMonth() === cursor.getMonth();
              return (
                <div
                  key={key}
                  className={`min-h-[86px] rounded-xl border p-1.5 ${
                    inMonth ? 'border-slate-100 bg-white' : 'border-transparent bg-slate-50/40'
                  }`}
                >
                  <div className="mb-1 flex justify-end">
                    <span
                      className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isSameDay(day, new Date())
                          ? 'bg-[#6D28D9] text-white'
                          : 'text-[#172033]'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayItems.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className="truncate rounded-md bg-[#38BDF8]/18 px-1.5 py-0.5 text-[11px] font-medium text-[#172033]"
                      >
                        {item.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <p className="text-[10px] text-[#64748B]">+{dayItems.length - 2} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : tab === 'list' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListFilter className="h-4 w-4 text-[#6D28D9]" />
              <span>Structured List</span>
            </CardTitle>
            <Select
              aria-label="Filter monthly items"
              className="w-36"
              value={listFilter}
              onChange={(e) =>
                setListFilter(e.target.value as 'all' | 'event' | 'task' | 'milestone')
              }
            >
              <option value="all">All Types</option>
              <option value="event">Events</option>
              <option value="task">Tasks</option>
              <option value="milestone">Milestones</option>
            </Select>
          </CardHeader>
          {filteredListItems.length === 0 ? (
            <EmptyState
              title="No matching items this month"
              description="Events, tasks with due dates, and milestones will appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredListItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#172033]">{item.title}</p>
                    <p className="text-xs text-[#64748B]">
                      {formatDisplayDate(item.startAt, 'EEE, d MMM yyyy')}
                      {item.status ? ` · ${item.status.replace('_', ' ')}` : ''}
                      {item.priority ? ` · ${item.priority}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.priority && <Badge tone="sunshine">{item.priority}</Badge>}
                    <Badge tone={item.type === 'event' ? 'sky' : item.type === 'milestone' ? 'coral' : 'violet'}>
                      {item.type}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : tab === 'agenda' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#38BDF8]" />
              <span>Day-by-Day Timeline Agenda</span>
            </CardTitle>
          </CardHeader>
          {agendaGroups.length === 0 ? (
            <EmptyState
              title="Nothing on the agenda"
              description="Scheduled events and time-blocked items will appear in chronological timeline order."
            />
          ) : (
            <div className="space-y-4">
              {agendaGroups.map(([dayKey, dayItems]) => (
                <div key={dayKey} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#6D28D9]">
                    {formatDisplayDate(`${dayKey}T00:00:00`, 'EEEE, d MMMM')}
                  </h3>
                  <div className="space-y-2 border-l-2 border-[#38BDF8]/50 pl-3">
                    {dayItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#172033]">{item.title}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                            <Clock className="h-3 w-3" />
                            <span>
                              {item.isAllDay
                                ? 'All day'
                                : `${formatTimeShort(item.startAt)} – ${formatTimeShort(item.endAt)}`}
                            </span>
                            <span>·</span>
                            <span>{formatDuration(item.startAt, item.endAt, item.isAllDay)}</span>
                          </p>
                        </div>
                        <Badge tone={item.type === 'event' ? 'sky' : 'mint'}>
                          {item.type}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {yearlyObjectivesForMonth.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Allocated Yearly Objectives ({year})</CardTitle>
                <Link to="/planner/yearly" className="text-xs font-semibold text-[#6D28D9] hover:underline">
                  Manage in Yearly Planner
                </Link>
              </CardHeader>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {yearlyObjectivesForMonth.map((obj, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#6D28D9]/8 px-3 py-2 text-sm font-medium text-[#172033]"
                  >
                    <span>{obj.text}</span>
                    <Badge tone="violet">
                      {obj.month ? format(new Date(year, obj.month - 1, 1), 'MMM') : 'All Year'}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {relevantGoals.length === 0 ? (
              <div className="sm:col-span-2">
                <EmptyState
                  title="No goals allocated to this month"
                  description="Create goals in the Goals module or allocate them to this month/quarter."
                  actionLabel="Open Goals"
                  onAction={() => {
                    window.location.href = '/goals';
                  }}
                />
              </div>
            ) : (
              relevantGoals.map((g) => (
                <Card key={g.id}>
                  <CardHeader>
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1.5">
                        <Badge tone="coral">{g.category}</Badge>
                        {g.targetQuarter && <Badge tone="violet">Q{g.targetQuarter}</Badge>}
                      </div>
                      <CardTitle className="flex items-center gap-1.5">
                        <Target className="h-4 w-4 shrink-0 text-[#F472B6]" />
                        <span className="truncate">{g.title}</span>
                      </CardTitle>
                    </div>
                    <Badge tone="coral">{g.progressPercent}%</Badge>
                  </CardHeader>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#F472B6]"
                      style={{ width: `${g.progressPercent}%` }}
                    />
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* Monthly Focus, Budget & Habit Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Monthly Focus &amp; Reflection</CardTitle>
            <Button size="sm" onClick={handleSaveReview} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </CardHeader>
          <div className="space-y-3">
            <Input
              value={focusStatement}
              onChange={(e) => setFocusStatement(e.target.value)}
              placeholder="Monthly focus statement…"
            />
            <Textarea
              rows={3}
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
              placeholder="Monthly reflection & takeaways…"
            />
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Month-at-a-Glance</CardTitle>
          </CardHeader>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-[#64748B]">Budget Remaining</span>
              <span className="tabular-nums font-bold">
                {formatCurrency(finance?.budgetRemaining || 0, currency, locale)}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-[#64748B]">Active Habits</span>
              <span className="tabular-nums font-semibold">{habits?.length || 0}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
