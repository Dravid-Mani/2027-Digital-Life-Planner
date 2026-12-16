import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays } from 'date-fns';
import { CheckCircle2, ChevronLeft, ChevronRight, Circle, Sparkles } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatDisplayDate, formatTimeShort, toDateKey } from '@/lib/date';
import type { DashboardData, JournalEntry, MoodType } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

export function DailyPlannerPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [cursor, setCursor] = React.useState(() => new Date());
  const dateKey = toDateKey(cursor);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', dateKey],
    queryFn: () =>
      api.get<{ data: DashboardData }>(`/dashboard?date=${dateKey}`).then((r) => r.data),
  });

  const { data: journalList } = useQuery({
    queryKey: ['journal', dateKey],
    queryFn: () =>
      api
        .get<{ data: JournalEntry[] }>(`/journal?from=${dateKey}&to=${dateKey}`)
        .then((r) => r.data),
  });

  const existingJournal = journalList?.[0];
  const [mood, setMood] = React.useState<MoodType>('GOOD');
  const [gratitude, setGratitude] = React.useState('');
  const [reflection, setReflection] = React.useState('');
  const [newTaskTitle, setNewTaskTitle] = React.useState('');
  const [savingJournal, setSavingJournal] = React.useState(false);

  React.useEffect(() => {
    setMood(existingJournal?.mood || 'GOOD');
    setGratitude(existingJournal?.gratitude || '');
    setReflection(existingJournal?.reflection || '');
  }, [existingJournal, dateKey]);

  const handleAddPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      await api.post('/tasks', {
        title: newTaskTitle.trim(),
        isDailyPriority: true,
        priorityDate: dateKey,
        dueDate: dateKey,
        priority: 'HIGH',
      });
      setNewTaskTitle('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard', dateKey] }),
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      ]);
      notify('Priority added');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add priority', 'error');
    }
  };

  const handleToggleTask = async (id: string, status: string) => {
    await api.patch(`/tasks/${id}`, { status: status === 'DONE' ? 'TODO' : 'DONE' });
    await queryClient.invalidateQueries({ queryKey: ['dashboard', dateKey] });
  };

  const handleToggleHabit = async (habitId: string, completedToday: boolean) => {
    await api.put(`/habits/${habitId}/logs/${dateKey}`, { completed: !completedToday });
    await queryClient.invalidateQueries({ queryKey: ['dashboard', dateKey] });
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJournal(true);
    try {
      await api.put(`/journal/${dateKey}`, { mood, gratitude, reflection });
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      notify('Daily reflection saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save reflection', 'error');
    } finally {
      setSavingJournal(false);
    }
  };

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (error || !data) return <ErrorBanner message="Failed to load daily planner" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Daily Planner
          </h1>
          <p className="tabular-nums text-sm text-[#64748B]">
            {formatDisplayDate(cursor, 'EEEE, d MMMM yyyy')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addDays(c, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addDays(c, 1))}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Top Priorities */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FBBF24]" />
              <span>Top Priorities</span>
            </CardTitle>
            <Badge tone="sunshine">
              {data.todayPriorities.completedCount}/{data.todayPriorities.totalCount}
            </Badge>
          </CardHeader>
          <form onSubmit={handleAddPriority} className="mb-4 flex gap-2">
            <Input
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a top priority for this day…"
            />
            <Button type="submit" size="sm">
              Add
            </Button>
          </form>
          <div className="space-y-2">
            {data.todayPriorities.items.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleToggleTask(t.id, t.status)}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2 text-left text-sm cursor-pointer"
              >
                {t.status === 'DONE' ? (
                  <CheckCircle2 className="h-5 w-5 text-[#34D399]" />
                ) : (
                  <Circle className="h-5 w-5 text-[#64748B]" />
                )}
                <span className={t.status === 'DONE' ? 'text-[#64748B] line-through' : ''}>
                  {t.title}
                </span>
              </button>
            ))}
          </div>
        </Card>

        {/* Schedule & Habits */}
        <div className="space-y-5 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle>Scheduled Events</CardTitle>
            </CardHeader>
            {data.upcomingEvents.filter((e) => e.startAt.startsWith(dateKey)).length === 0 ? (
              <p className="text-sm text-[#64748B]">No events scheduled for this date.</p>
            ) : (
              <div className="space-y-2">
                {data.upcomingEvents
                  .filter((e) => e.startAt.startsWith(dateKey))
                  .map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-[#172033]">{ev.title}</span>
                      <span className="tabular-nums text-xs text-[#64748B]">
                        {ev.isAllDay ? 'All day' : formatTimeShort(ev.startAt)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Daily Habits</CardTitle>
            </CardHeader>
            <div className="flex flex-wrap gap-2">
              {data.habitToggles.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={h.completedToday}
                  onClick={() => handleToggleHabit(h.id, h.completedToday)}
                  className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold cursor-pointer ${
                    h.completedToday
                      ? 'border-[#34D399] bg-[#34D399]/20 text-[#172033]'
                      : 'border-slate-200 bg-white text-[#64748B]'
                  }`}
                >
                  {h.name}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* End-of-Day Reflection */}
      <Card>
        <CardHeader>
          <CardTitle>End-of-Day Reflection &amp; Gratitude</CardTitle>
        </CardHeader>
        <form onSubmit={handleSaveJournal} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Mood</label>
              <Select value={mood} onChange={(e) => setMood(e.target.value as MoodType)}>
                <option value="GREAT">Great</option>
                <option value="GOOD">Good</option>
                <option value="NEUTRAL">Neutral</option>
                <option value="LOW">Low</option>
                <option value="STRESSED">Stressed</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Gratitude
              </label>
              <Input
                value={gratitude}
                onChange={(e) => setGratitude(e.target.value)}
                placeholder="What are you grateful for today?"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#64748B]">
              Daily Reflection
            </label>
            <Textarea
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Capture highlights, lessons, and tomorrow's intention…"
            />
          </div>
          <Button type="submit" disabled={savingJournal}>
            {savingJournal ? 'Saving…' : 'Save Daily Reflection'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
