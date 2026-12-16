import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import { Flame, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { toDateKey, toMonthKey } from '@/lib/date';
import type { Habit, HabitFrequency } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

export function HabitsPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const today = React.useMemo(() => new Date(), []);
  const dateKey = toDateKey(today);
  const monthKey = toMonthKey(today);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [name, setName] = React.useState('');
  const [frequency, setFrequency] = React.useState<HabitFrequency>('DAILY');
  const [submitting, setSubmitting] = React.useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['habits', dateKey, monthKey],
    queryFn: () =>
      api
        .get<{ data: Habit[] }>(`/habits?date=${dateKey}&month=${monthKey}`)
        .then((r) => r.data),
  });

  const monthDays = eachDayOfInterval({
    start: startOfMonth(today),
    end: endOfMonth(today),
  });

  const handleToggleDay = async (habitId: string, dayKey: string, currentlyCompleted: boolean) => {
    try {
      await api.put(`/habits/${habitId}/logs/${dayKey}`, {
        completed: !currentlyCompleted,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['habits'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update habit log', 'error');
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/habits', { name, frequency });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['habits'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      notify('Habit created');
      setName('');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create habit', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await api.delete(`/habits/${deleteId}`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['habits'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
    notify('Habit deleted');
    setDeleteId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Habit Tracker
          </h1>
          <p className="text-sm text-[#64748B]">
            Daily check-ins, streak engine, and monthly consistency grid for {format(today, 'MMMM yyyy')}.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> New Habit
        </Button>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner message="Failed to load habits" onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState
          title="No habits tracked yet"
          description="Create daily or weekday habits to build lasting routines."
          actionLabel="Create Habit"
          onAction={() => setModalOpen(true)}
          icon={<Flame className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {data.map((habit) => {
            const completedSet = new Set(habit.completedDatesInMonth);
            return (
              <Card key={habit.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CardTitle>{habit.name}</CardTitle>
                    <Badge tone="mint">{habit.currentStreak}d streak</Badge>
                    <Badge tone="slate">Best {habit.bestStreak}d</Badge>
                    <Badge tone="sky">{habit.completionRateMonth}% this month</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={habit.completedToday ? 'default' : 'outline'}
                      aria-pressed={habit.completedToday}
                      onClick={() => handleToggleDay(habit.id, dateKey, habit.completedToday)}
                    >
                      {habit.completedToday ? 'Completed Today' : 'Mark Today'}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete habit"
                      onClick={() => setDeleteId(habit.id)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </CardHeader>

                {/* Monthly Grid */}
                <div className="flex flex-wrap gap-1.5">
                  {monthDays.map((d) => {
                    const key = toDateKey(d);
                    const done = completedSet.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        title={`${key}: ${done ? 'Completed' : 'Not completed'}`}
                        onClick={() => handleToggleDay(habit.id, key, done)}
                        className={`tabular-nums flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          done
                            ? 'bg-[#34D399] text-[#172033] font-bold'
                            : 'bg-slate-100 text-[#64748B] hover:bg-slate-200'
                        }`}
                      >
                        {d.getDate()}
                      </button>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent title="Create Habit">
          <form onSubmit={handleCreateHabit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Habit Name</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Walk 30m"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Frequency</label>
              <Select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKDAYS">Weekdays</option>
                <option value="X_PER_WEEK">Weekly Target</option>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Habit'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Habit"
        description="This permanently deletes this habit and its completion history."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}
