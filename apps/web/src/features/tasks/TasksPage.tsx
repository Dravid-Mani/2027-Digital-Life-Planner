import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatDisplayDate, toDateKey } from '@/lib/date';
import type { Goal, Task, TaskCategory, TaskPriority, TaskStatus } from '@/types/api';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

function toDateInputValue(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const PRIORITY_STRIPE: Record<TaskPriority, string> = {
  URGENT: 'bg-rose-500',
  HIGH: 'bg-[#FBBF24]',
  MEDIUM: 'bg-[#38BDF8]',
  LOW: 'bg-slate-300',
};

export function TasksPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [priorityFilter, setPriorityFilter] = React.useState<string>('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('');
  const [sortBy, setSortBy] = React.useState<'dueDate' | 'priority' | 'title'>('dueDate');
  const [search, setSearch] = React.useState('');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [priority, setPriority] = React.useState<TaskPriority>('MEDIUM');
  const [status, setStatus] = React.useState<TaskStatus>('TODO');
  const [categoryId, setCategoryId] = React.useState('');
  const [goalId, setGoalId] = React.useState('');
  const [startDate, setStartDate] = React.useState(() => toDateKey());
  const [dueDate, setDueDate] = React.useState('');
  const [isDailyPriority, setIsDailyPriority] = React.useState(false);
  const [priorityDate, setPriorityDate] = React.useState('');
  const [recurrenceRule, setRecurrenceRule] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const queryParams = new URLSearchParams();
  if (statusFilter) queryParams.set('status', statusFilter);
  if (priorityFilter) queryParams.set('priority', priorityFilter);
  if (categoryFilter) queryParams.set('categoryId', categoryFilter);
  if (search.trim()) queryParams.set('search', search.trim());

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tasks', statusFilter, priorityFilter, categoryFilter, search],
    queryFn: () =>
      api.get<{ data: Task[] }>(`/tasks?${queryParams.toString()}`).then((r) => r.data),
  });

  const { data: goals } = useQuery({
    queryKey: ['goals'],
    queryFn: () => api.get<{ data: Goal[] }>('/goals').then((r) => r.data),
  });

  const { data: categories } = useQuery({
    queryKey: ['task-categories'],
    queryFn: () =>
      api.get<{ data: TaskCategory[] }>('/task-categories').then((r) => r.data),
  });

  const resetForm = () => {
    setEditingTask(null);
    setTitle('');
    setNotes('');
    setPriority('MEDIUM');
    setStatus('TODO');
    setCategoryId('');
    setGoalId('');
    setStartDate(toDateKey());
    setDueDate('');
    setIsDailyPriority(false);
    setPriorityDate('');
    setRecurrenceRule('');
    setFormError(null);
  };

  const openCreateModal = () => {
    resetForm();
    setStartDate(toDateKey());
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setNotes(task.notes || '');
    setPriority(task.priority);
    setStatus(task.status);
    setCategoryId(task.categoryId || '');
    setGoalId(task.goalId || '');
    setStartDate(toDateInputValue(task.startDate));
    setDueDate(toDateInputValue(task.dueDate));
    setIsDailyPriority(task.isDailyPriority);
    setPriorityDate(toDateInputValue(task.priorityDate));
    setRecurrenceRule(task.recurrenceRule || '');
    setFormError(null);
    setModalOpen(true);
  };

  const invalidateTaskQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['goals'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['calendar'] }),
      queryClient.invalidateQueries({ queryKey: ['planners'] }),
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Task title is required');
      return;
    }
    if (trimmedTitle.length > 240) {
      setFormError('Task title must be 240 characters or fewer');
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setFormError('Due date cannot be earlier than start date');
      return;
    }

    setSubmitting(true);
    try {
      if (editingTask) {
        await api.patch(`/tasks/${editingTask.id}`, {
          title: trimmedTitle,
          notes: notes.trim() || null,
          priority,
          status,
          categoryId: categoryId || null,
          goalId: goalId || null,
          startDate: startDate || null,
          dueDate: dueDate || null,
          isDailyPriority,
          priorityDate: isDailyPriority ? priorityDate || dueDate || null : null,
          recurrenceRule: recurrenceRule.trim() || null,
        });
        await invalidateTaskQueries();
        notify('Task updated');
      } else {
        await api.post('/tasks', {
          title: trimmedTitle,
          notes: notes.trim() || undefined,
          priority,
          status,
          categoryId: categoryId || undefined,
          goalId: goalId || undefined,
          startDate: startDate || toDateKey(),
          dueDate: dueDate || undefined,
          isDailyPriority,
          priorityDate: isDailyPriority ? priorityDate || dueDate || undefined : undefined,
          recurrenceRule: recurrenceRule.trim() || undefined,
        });
        await invalidateTaskQueries();
        notify('Task created');
      }

      setModalOpen(false);
      resetForm();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : editingTask
            ? 'Failed to update task'
            : 'Failed to create task';
      setFormError(msg);
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (task: Task) => {
    const nextStatus: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    try {
      await api.patch(`/tasks/${task.id}`, { status: nextStatus });
      await invalidateTaskQueries();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/tasks/${deleteId}`);
      await invalidateTaskQueries();
      notify('Task deleted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    } finally {
      setDeleteId(null);
    }
  };

  const sortedTasks = React.useMemo(() => {
    const list = [...(data || [])];
    list.sort((a, b) => {
      if (sortBy === 'priority') {
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return da - db;
    });
    return list;
  }, [data, sortBy]);

  const activeTasks = React.useMemo(
    () => sortedTasks.filter((t) => t.status !== 'DONE' && t.status !== 'ARCHIVED'),
    [sortedTasks],
  );
  const completedTasks = React.useMemo(
    () => sortedTasks.filter((t) => t.status === 'DONE' || t.status === 'ARCHIVED'),
    [sortedTasks],
  );

  const stats = React.useMemo(() => {
    const all = data || [];
    return {
      total: all.length,
      todo: all.filter((t) => t.status === 'TODO').length,
      inProgress: all.filter((t) => t.status === 'IN_PROGRESS').length,
      done: all.filter((t) => t.status === 'DONE').length,
      highPriority: all.filter(
        (t) => t.status !== 'DONE' && (t.priority === 'URGENT' || t.priority === 'HIGH'),
      ).length,
    };
  }, [data]);

  const renderTaskRow = (task: Task) => {
    const done = task.status === 'DONE';
    return (
      <Card
        key={task.id}
        className="relative flex items-center justify-between gap-3 overflow-hidden p-4 pl-5"
      >
        <span
          aria-hidden="true"
          className={`absolute bottom-0 left-0 top-0 w-1 ${PRIORITY_STRIPE[task.priority]}`}
        />
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={() => handleToggleStatus(task)}
            aria-label={`Toggle ${task.title}`}
            className="mt-0.5 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-slate-100 cursor-pointer"
          >
            {done ? (
              <CheckCircle2 className="h-5 w-5 text-[#34D399]" />
            ) : (
              <Circle className="h-5 w-5 text-[#64748B]" />
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p
                className={`text-sm font-semibold ${
                  done ? 'text-[#64748B] line-through' : 'text-[#172033]'
                }`}
              >
                {task.title}
              </p>
              {task.isDailyPriority && (
                <Badge tone="violet">
                  <Sparkles className="h-3 w-3" /> Daily Priority
                </Badge>
              )}
            </div>
            {task.notes && (
              <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">{task.notes}</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <Badge
                tone={
                  task.priority === 'URGENT' || task.priority === 'HIGH'
                    ? 'sunshine'
                    : 'slate'
                }
              >
                <Flag className="h-3 w-3" /> {task.priority}
              </Badge>
              <Badge tone={done ? 'mint' : task.status === 'IN_PROGRESS' ? 'sky' : 'slate'}>
                {task.status.replace('_', ' ')}
              </Badge>
              {task.category && <Badge tone="sky">{task.category.name}</Badge>}
              {task.goal && (
                <Badge tone="coral">
                  <Target className="h-3 w-3" /> {task.goal.title}
                </Badge>
              )}
              {task.startDate && (
                <span className="tabular-nums inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Start {formatDisplayDate(task.startDate, 'd MMM')}
                </span>
              )}
              {task.dueDate && (
                <span className="tabular-nums inline-flex items-center gap-1 font-medium text-[#172033]">
                  <Calendar className="h-3 w-3 text-[#38BDF8]" /> Due{' '}
                  {formatDisplayDate(task.dueDate, 'd MMM')}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            aria-label={`Edit ${task.title}`}
            onClick={() => openEditModal(task)}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Edit</span>
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Delete ${task.title}`}
            onClick={() => setDeleteId(task.id)}
          >
            <Trash2 className="h-4 w-4 text-rose-500" />
          </Button>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            To-Do &amp; Task Management
          </h1>
          <p className="text-sm text-[#64748B]">
            Link tasks to goals and due dates—updates sync across your calendar and progress bars.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" /> New Task
        </Button>
      </div>

      {/* Task Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card interactive={false} className="p-3.5">
          <p className="text-xs font-medium text-[#64748B]">Active To Do</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#172033]">
            {stats.todo + stats.inProgress}
          </p>
        </Card>
        <Card interactive={false} className="p-3.5">
          <p className="text-xs font-medium text-[#64748B]">In Progress</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#38BDF8]">{stats.inProgress}</p>
        </Card>
        <Card interactive={false} className="p-3.5">
          <p className="text-xs font-medium text-[#64748B]">High / Urgent</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#FBBF24]">
            {stats.highPriority}
          </p>
        </Card>
        <Card interactive={false} className="p-3.5">
          <p className="text-xs font-medium text-[#64748B]">Completed</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#34D399]">{stats.done}</p>
        </Card>
      </div>

      {/* Filters & Sort */}
      <Card interactive={false} className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title or notes…"
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Done</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
          <Select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority' | 'title')}
          >
            <option value="dueDate">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="title">Sort: Title (A–Z)</option>
          </Select>
        </div>
        {categories && categories.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === ''
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-slate-100 text-[#64748B] hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === c.id
                    ? 'bg-[#6D28D9] text-white'
                    : 'bg-slate-100 text-[#64748B] hover:bg-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </Card>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner message="Failed to load tasks" onRetry={() => refetch()} />
      ) : !sortedTasks.length ? (
        <EmptyState
          title="No tasks match your filter"
          description="Create your first task to start organizing your day and goals."
          actionLabel="Create Task"
          onAction={openCreateModal}
        />
      ) : (
        <div className="space-y-6">
          {activeTasks.length > 0 && (
            <section className="space-y-2.5" aria-label="Active tasks">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Active Tasks ({activeTasks.length})
                </h2>
              </div>
              <div className="space-y-2.5">{activeTasks.map(renderTaskRow)}</div>
            </section>
          )}

          {completedTasks.length > 0 && (
            <section className="space-y-2.5" aria-label="Completed tasks">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Completed &amp; Archived ({completedTasks.length})
                </h2>
              </div>
              <div className="space-y-2.5 opacity-90">{completedTasks.map(renderTaskRow)}</div>
            </section>
          )}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent title={editingTask ? 'Edit Task' : 'Create New Task'}>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="task-title" className="mb-1 block text-xs font-medium text-[#64748B]">
                Title
              </label>
              <Input
                id="task-title"
                required
                maxLength={240}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Finalize Q1 reading list"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-priority" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Priority
                </label>
                <Select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </div>
              <div>
                <label htmlFor="task-status" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Status
                </label>
                <Select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-start-date" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Start Date
                </label>
                <Input
                  id="task-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="task-due-date" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Due Date
                </label>
                <Input
                  id="task-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-category" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Category
                </label>
                <Select
                  id="task-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">No category</option>
                  {categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor="task-goal" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Link to Goal
                </label>
                <Select
                  id="task-goal"
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                >
                  <option value="">No linked goal</option>
                  {goals?.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-recurrence" className="mb-1 block text-xs font-medium text-[#64748B]">
                  Recurrence
                </label>
                <Select
                  id="task-recurrence"
                  value={recurrenceRule}
                  onChange={(e) => setRecurrenceRule(e.target.value)}
                >
                  <option value="">Does not repeat</option>
                  <option value="FREQ=DAILY">Daily</option>
                  <option value="FREQ=WEEKLY">Weekly</option>
                  <option value="FREQ=MONTHLY">Monthly</option>
                </Select>
              </div>
              {isDailyPriority && (
                <div>
                  <label htmlFor="task-priority-date" className="mb-1 block text-xs font-medium text-[#64748B]">
                    Priority Date
                  </label>
                  <Input
                    id="task-priority-date"
                    type="date"
                    value={priorityDate}
                    onChange={(e) => setPriorityDate(e.target.value)}
                  />
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-[#172033]">
              <input
                type="checkbox"
                checked={isDailyPriority}
                onChange={(e) => setIsDailyPriority(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#6D28D9]"
              />
              Pin as Daily Priority
            </label>

            <div>
              <label htmlFor="task-notes" className="mb-1 block text-xs font-medium text-[#64748B]">
                Description / Notes
              </label>
              <Textarea
                id="task-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional details…"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? 'Saving…'
                  : editingTask
                    ? 'Save Changes'
                    : 'Create Task'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Task"
        description="This will remove the task from your list and calendar."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}
