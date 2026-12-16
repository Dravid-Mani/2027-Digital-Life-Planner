import * as React from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { toDateKey } from '@/lib/date';
import type {
  FinancialAccount,
  GoalCategory,
  HabitFrequency,
  MoodType,
  TaskPriority,
} from '@/types/api';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export type QuickAddType =
  | 'task'
  | 'priority'
  | 'event'
  | 'goal'
  | 'habit'
  | 'note'
  | 'journal'
  | 'expense'
  | 'income';

const QUICK_ADD_TYPES: Array<{ value: QuickAddType; label: string }> = [
  { value: 'task', label: 'Task' },
  { value: 'priority', label: 'Daily Priority' },
  { value: 'event', label: 'Event' },
  { value: 'goal', label: 'Goal' },
  { value: 'habit', label: 'Habit' },
  { value: 'note', label: 'Note' },
  { value: 'journal', label: 'Journal Entry' },
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

function inferDefaultType(pathname: string): QuickAddType {
  if (pathname.startsWith('/calendar')) return 'event';
  if (pathname.startsWith('/goals')) return 'goal';
  if (pathname.startsWith('/habits')) return 'habit';
  if (pathname.startsWith('/finance')) return 'expense';
  if (pathname.startsWith('/notes')) return 'note';
  if (pathname.startsWith('/planner/daily')) return 'priority';
  return 'task';
}

export function QuickAddModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [type, setType] = React.useState<QuickAddType>(() =>
    inferDefaultType(location.pathname),
  );
  const [title, setTitle] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [date, setDate] = React.useState(() => toDateKey());
  const [startDate, setStartDate] = React.useState(() => toDateKey());
  const [startTime, setStartTime] = React.useState('09:00');
  const [endTime, setEndTime] = React.useState('10:00');
  const [locationText, setLocationText] = React.useState('');
  const [priority, setPriority] = React.useState<TaskPriority>('MEDIUM');

  // Goal fields
  const [goalCategory, setGoalCategory] = React.useState<GoalCategory>('PERSONAL');
  const [targetValue, setTargetValue] = React.useState('');
  const [metricUnit, setMetricUnit] = React.useState('');

  // Habit fields
  const [habitFrequency, setHabitFrequency] = React.useState<HabitFrequency>('DAILY');
  const [targetPerWeek, setTargetPerWeek] = React.useState('4');
  const [reminderTime, setReminderTime] = React.useState('');

  // Journal fields
  const [mood, setMood] = React.useState<MoodType>('GOOD');
  const [gratitude, setGratitude] = React.useState('');

  // Note tags
  const [tagsInput, setTagsInput] = React.useState('');

  // Finance fields
  const [amount, setAmount] = React.useState('');
  const [category, setCategory] = React.useState('General');
  const [accountId, setAccountId] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      const todayKey = toDateKey();
      const nextType = inferDefaultType(location.pathname);
      setType(nextType);
      setDate(todayKey);
      setStartDate(todayKey);
      setCategory(nextType === 'income' ? 'Salary' : 'General');
    }
  }, [open, location.pathname]);

  const handleTypeChange = (nextType: QuickAddType) => {
    setType(nextType);
    if (nextType === 'income') {
      setCategory((c) => (c === 'General' ? 'Salary' : c));
    } else if (nextType === 'expense') {
      setCategory((c) => (c === 'Salary' ? 'General' : c));
    }
  };

  const { data: accounts } = useQuery({
    queryKey: ['finance', 'accounts'],
    queryFn: () =>
      api.get<{ data: FinancialAccount[] }>('/finance/accounts').then((r) => r.data),
    enabled: open && (type === 'expense' || type === 'income'),
  });

  React.useEffect(() => {
    if (accounts?.length && !accountId) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  const resetAndClose = () => {
    setTitle('');
    setNotes('');
    setAmount('');
    setGratitude('');
    setLocationText('');
    setTargetValue('');
    setMetricUnit('');
    setTagsInput('');
    setReminderTime('');
    onOpenChange(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const todayKey = toDateKey();

      if (type === 'task' || type === 'priority') {
        if (!title.trim()) {
          notify('Title is required', 'error');
          setSubmitting(false);
          return;
        }
        const effectiveStartDate = startDate || todayKey;
        if (date && effectiveStartDate && date < effectiveStartDate) {
          notify('Due date cannot be earlier than start date', 'error');
          setSubmitting(false);
          return;
        }
        await api.post('/tasks', {
          title: title.trim(),
          notes: notes.trim() || undefined,
          priority,
          startDate: effectiveStartDate,
          dueDate: date || undefined,
          isDailyPriority: type === 'priority',
          priorityDate: type === 'priority' ? date || todayKey : undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['tasks'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
          queryClient.invalidateQueries({ queryKey: ['calendar'] }),
          queryClient.invalidateQueries({ queryKey: ['planners'] }),
        ]);
      } else if (type === 'event') {
        if (!title.trim()) {
          notify('Event title is required', 'error');
          setSubmitting(false);
          return;
        }
        const localStart = new Date(`${date}T${startTime || '09:00'}:00`);
        const localEnd = new Date(`${date}T${endTime || '10:00'}:00`);
        if (Number.isNaN(localStart.getTime()) || Number.isNaN(localEnd.getTime())) {
          notify('Please enter valid start and end times', 'error');
          setSubmitting(false);
          return;
        }
        if (localEnd <= localStart) {
          notify('End time must be after start time', 'error');
          setSubmitting(false);
          return;
        }
        await api.post('/calendar/events', {
          title: title.trim(),
          description: notes.trim() || undefined,
          location: locationText.trim() || undefined,
          startAt: localStart.toISOString(),
          endAt: localEnd.toISOString(),
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['calendar'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        ]);
      } else if (type === 'goal') {
        if (!title.trim()) {
          notify('Goal title is required', 'error');
          setSubmitting(false);
          return;
        }
        const parsedYear = Number(date.slice(0, 4)) || 2027;
        const parsedMonth = Number(date.slice(5, 7)) || 1;
        const derivedQuarter = Math.ceil(parsedMonth / 3);
        await api.post('/goals', {
          title: title.trim(),
          description: notes.trim() || undefined,
          category: goalCategory,
          targetYear: parsedYear,
          targetQuarter: derivedQuarter,
          targetMonth: parsedMonth,
          deadline: date || undefined,
          targetValue: targetValue ? Number(targetValue) : undefined,
          metricUnit: metricUnit.trim() || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['goals'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
          queryClient.invalidateQueries({ queryKey: ['planners'] }),
        ]);
      } else if (type === 'habit') {
        if (!title.trim()) {
          notify('Habit name is required', 'error');
          setSubmitting(false);
          return;
        }
        await api.post('/habits', {
          name: title.trim(),
          notes: notes.trim() || undefined,
          frequency: habitFrequency,
          targetPerWeek:
            habitFrequency === 'X_PER_WEEK' ? Number(targetPerWeek) || 3 : undefined,
          reminderTime: reminderTime || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['habits'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        ]);
      } else if (type === 'note') {
        const parsedTags = tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        if (date && !parsedTags.includes(date)) {
          parsedTags.push(date);
        }
        await api.post('/notes', {
          title: title.trim() || `Note (${date})`,
          content: notes.trim() || title.trim(),
          tags: parsedTags,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['notes'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        ]);
      } else if (type === 'journal') {
        await api.put(`/journal/${date}`, {
          mood,
          gratitude: gratitude.trim() || title.trim() || undefined,
          reflection: notes.trim() || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['journal'] }),
          queryClient.invalidateQueries({ queryKey: ['planners'] }),
        ]);
      } else if (type === 'expense' || type === 'income') {
        if (!accountId) {
          notify('Please create a financial account first in Finance', 'error');
          setSubmitting(false);
          return;
        }
        await api.post('/finance/transactions', {
          accountId,
          type: type === 'income' ? 'INCOME' : 'EXPENSE',
          category: category.trim() || (type === 'income' ? 'Salary' : 'General'),
          amount: Number(amount),
          transactionDate: date,
          description: title.trim() || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['finance'] }),
          queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        ]);
      }

      notify('Saved to your 2027 planner');
      resetAndClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save item', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Global Quick Add"
        description="Capture anything into your planner without leaving your current view."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Item type">
            {QUICK_ADD_TYPES.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={type === item.value}
                onClick={() => handleTypeChange(item.value)}
                className={`min-h-[36px] rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                  type === item.value
                    ? 'bg-[#6D28D9] text-white shadow-sm'
                    : 'bg-slate-100 text-[#64748B] hover:bg-slate-200 hover:text-[#172033]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {type !== 'journal' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                {type === 'expense' || type === 'income'
                  ? 'Description'
                  : type === 'habit'
                    ? 'Habit Name'
                    : 'Title'}
              </label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Enter ${type} ${type === 'habit' ? 'name' : 'title'}…`}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                {type === 'task' || type === 'priority'
                  ? 'Due Date'
                  : type === 'goal'
                    ? 'Target Deadline'
                    : 'Date'}
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            {(type === 'task' || type === 'priority') && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
            )}

            {type === 'journal' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Mood
                </label>
                <Select
                  value={mood}
                  onChange={(e) => setMood(e.target.value as MoodType)}
                >
                  <option value="GREAT">Great</option>
                  <option value="GOOD">Good</option>
                  <option value="NEUTRAL">Neutral</option>
                  <option value="LOW">Low</option>
                  <option value="STRESSED">Stressed</option>
                </Select>
              </div>
            )}

            {type === 'goal' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Category
                </label>
                <Select
                  value={goalCategory}
                  onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}
                >
                  <option value="CAREER">Career</option>
                  <option value="HEALTH">Health</option>
                  <option value="FINANCE">Finance</option>
                  <option value="LEARNING">Learning</option>
                  <option value="PERSONAL">Personal</option>
                  <option value="RELATIONSHIPS">Relationships</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
            )}

            {type === 'habit' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Frequency
                </label>
                <Select
                  value={habitFrequency}
                  onChange={(e) => setHabitFrequency(e.target.value as HabitFrequency)}
                >
                  <option value="DAILY">Daily</option>
                  <option value="WEEKDAYS">Weekdays</option>
                  <option value="X_PER_WEEK">X times per week</option>
                </Select>
              </div>
            )}

            {type === 'note' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Tags (comma separated)
                </label>
                <Input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="ideas, 2027"
                />
              </div>
            )}

            {(type === 'expense' || type === 'income') && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Amount
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            )}

            {type === 'event' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Location (Optional)
                </label>
                <Input
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="Studio / Zoom"
                />
              </div>
            )}
          </div>

          {(type === 'task' || type === 'priority') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Priority
              </label>
              <Select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          )}

          {type === 'event' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Start Time (Local)
                </label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  End Time (Local)
                </label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
          )}

          {type === 'goal' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Target Value (Optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="24"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Unit (Optional)
                </label>
                <Input
                  value={metricUnit}
                  onChange={(e) => setMetricUnit(e.target.value)}
                  placeholder="books, km, ₹"
                />
              </div>
            </div>
          )}

          {type === 'habit' && (
            <div className="grid grid-cols-2 gap-3">
              {habitFrequency === 'X_PER_WEEK' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Target / Week
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="7"
                    value={targetPerWeek}
                    onChange={(e) => setTargetPerWeek(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Reminder Time (Optional)
                </label>
                <Input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                />
              </div>
            </div>
          )}

          {type === 'journal' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Gratitude
              </label>
              <Input
                value={gratitude}
                onChange={(e) => setGratitude(e.target.value)}
                placeholder="What are you grateful for today?"
              />
            </div>
          )}

          {(type === 'expense' || type === 'income') && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Account
                </label>
                <Select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  required
                >
                  {!accounts?.length && <option value="">No accounts found</option>}
                  {accounts?.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Category
                </label>
                <Input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={type === 'income' ? 'Salary' : 'Groceries'}
                />
              </div>
            </div>
          )}

          {type !== 'expense' && type !== 'income' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                {type === 'journal' ? 'Reflection' : type === 'note' ? 'Content' : 'Notes'}
              </label>
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  type === 'journal'
                    ? 'Write your reflection for the day…'
                    : 'Optional details…'
                }
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={resetAndClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
