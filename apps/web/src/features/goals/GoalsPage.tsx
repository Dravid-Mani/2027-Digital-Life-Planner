import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { Goal, GoalCategory, GoalStatus } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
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

function getProgressExplanation(goal: Goal): string {
  const mode = goal.progressMode ?? (goal.targetValue ? 'TARGET' : goal.milestones.length ? 'MILESTONES' : 'STATUS');
  if (mode === 'TARGET') {
    return `Target: ${goal.currentValue} / ${goal.targetValue} ${goal.metricUnit || ''}`.trim();
  }
  if (mode === 'MILESTONES') {
    const done = goal.milestones.filter((m) => m.isCompleted).length;
    return `Milestones: ${done} / ${goal.milestones.length} completed`;
  }
  if (mode === 'TASKS') {
    const done = goal.tasks.filter((t) => t.status === 'DONE').length;
    return `Linked Tasks: ${done} / ${goal.tasks.length} completed`;
  }
  return `Status: ${goal.status.replace('_', ' ')}`;
}

export function GoalsPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [categoryFilter, setCategoryFilter] = React.useState('');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<Goal | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [milestoneInputs, setMilestoneInputs] = React.useState<Record<string, string>>({});
  const [valueInputs, setValueInputs] = React.useState<Record<string, string>>({});

  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [category, setCategory] = React.useState<GoalCategory>('PERSONAL');
  const [status, setStatus] = React.useState<GoalStatus>('IN_PROGRESS');
  const [targetYear, setTargetYear] = React.useState('2027');
  const [targetQuarter, setTargetQuarter] = React.useState('1');
  const [targetMonth, setTargetMonth] = React.useState('');
  const [deadline, setDeadline] = React.useState('');
  const [targetValue, setTargetValue] = React.useState('');
  const [currentValue, setCurrentValue] = React.useState('0');
  const [metricUnit, setMetricUnit] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['goals', categoryFilter],
    queryFn: () =>
      api
        .get<{ data: Goal[] }>(
          categoryFilter ? `/goals?category=${categoryFilter}` : '/goals',
        )
        .then((r) => r.data),
  });

  const invalidateGoalQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['goals'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['planners'] }),
    ]);
  };

  const resetForm = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setCategory('PERSONAL');
    setStatus('IN_PROGRESS');
    setTargetYear('2027');
    setTargetQuarter('1');
    setTargetMonth('');
    setDeadline('');
    setTargetValue('');
    setCurrentValue('0');
    setMetricUnit('');
  };

  const openCreateModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description || '');
    setCategory(goal.category);
    setStatus(goal.status);
    setTargetYear(String(goal.targetYear || 2027));
    setTargetQuarter(goal.targetQuarter ? String(goal.targetQuarter) : '');
    setTargetMonth(goal.targetMonth ? String(goal.targetMonth) : '');
    setDeadline(goal.deadline ? goal.deadline.slice(0, 10) : '');
    setTargetValue(goal.targetValue !== null && goal.targetValue !== undefined ? String(goal.targetValue) : '');
    setCurrentValue(String(goal.currentValue ?? 0));
    setMetricUnit(goal.metricUnit || '');
    setModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        status,
        targetYear: Number(targetYear) || 2027,
        targetQuarter: targetQuarter ? Number(targetQuarter) : undefined,
        targetMonth: targetMonth ? Number(targetMonth) : undefined,
        deadline: deadline || undefined,
        targetValue: targetValue ? Number(targetValue) : undefined,
        currentValue: currentValue ? Number(currentValue) : 0,
        metricUnit: metricUnit.trim() || undefined,
      };
      if (editingGoal) {
        await api.patch(`/goals/${editingGoal.id}`, payload);
        notify('Goal updated');
      } else {
        await api.post('/goals', payload);
        notify('Goal created');
      }
      await invalidateGoalQueries();
      resetForm();
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save goal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMilestone = async (
    goalId: string,
    milestoneId: string,
    isCompleted: boolean,
  ) => {
    try {
      await api.patch(`/goals/${goalId}/milestones/${milestoneId}`, {
        isCompleted: !isCompleted,
      });
      await invalidateGoalQueries();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update milestone', 'error');
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    const mTitle = (milestoneInputs[goalId] || '').trim();
    if (!mTitle) return;
    try {
      await api.post(`/goals/${goalId}/milestones`, { title: mTitle });
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
      await invalidateGoalQueries();
      notify('Milestone added');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add milestone', 'error');
    }
  };

  const handleUpdateCurrentValue = async (goal: Goal) => {
    const raw = valueInputs[goal.id];
    if (raw === undefined || raw === '') return;
    const numeric = Number(raw);
    if (Number.isNaN(numeric) || numeric < 0) return;
    try {
      await api.patch(`/goals/${goal.id}`, { currentValue: numeric });
      setValueInputs((prev) => ({ ...prev, [goal.id]: '' }));
      await invalidateGoalQueries();
      notify('Goal progress updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update progress', 'error');
    }
  };

  const handleDeleteGoal = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/goals/${deleteId}`);
      await invalidateGoalQueries();
      notify('Goal deleted');
      setDeleteId(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete goal', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Goals &amp; Milestones
          </h1>
          <p className="text-sm text-[#64748B]">
            Track measurable targets, milestones, and linked tasks in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            aria-label="Filter by category"
            className="w-40"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            <option value="CAREER">Career</option>
            <option value="HEALTH">Health</option>
            <option value="FINANCE">Finance</option>
            <option value="LEARNING">Learning</option>
            <option value="PERSONAL">Personal</option>
            <option value="RELATIONSHIPS">Relationships</option>
          </Select>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> New Goal
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner message="Failed to load goals" onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState
          title="No goals yet"
          description="Define your 2027 goals and break them into achievable milestones."
          actionLabel="Create First Goal"
          onAction={openCreateModal}
          icon={<Target className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {data.map((goal) => (
            <Card key={goal.id}>
              <CardHeader>
                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone="coral">{goal.category}</Badge>
                    {goal.targetQuarter && (
                      <Badge tone="violet">Q{goal.targetQuarter} {goal.targetYear}</Badge>
                    )}
                    {goal.targetMonth && (
                      <Badge tone="sky">Month {goal.targetMonth}</Badge>
                    )}
                  </div>
                  <CardTitle className="text-lg">{goal.title}</CardTitle>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Edit ${goal.title}`}
                    onClick={() => openEditModal(goal)}
                  >
                    <Pencil className="h-4 w-4 text-[#64748B]" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${goal.title}`}
                    onClick={() => setDeleteId(goal.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </CardHeader>

              {goal.description && (
                <p className="mb-3 text-sm text-[#64748B]">{goal.description}</p>
              )}

              <div className="mb-4">
                <div className="mb-1 flex justify-between text-xs font-semibold">
                  <span className="text-[#64748B]">{getProgressExplanation(goal)}</span>
                  <span className="tabular-nums text-[#6D28D9]">{goal.progressPercent}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#F472B6] transition-all"
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>
                {goal.targetValue !== null && goal.targetValue !== undefined && goal.targetValue > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      aria-label={`Update progress for ${goal.title}`}
                      placeholder={`Current (${goal.currentValue})`}
                      value={valueInputs[goal.id] ?? ''}
                      onChange={(e) =>
                        setValueInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      className="h-9 min-h-[36px] text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleUpdateCurrentValue(goal)}
                    >
                      Update
                    </Button>
                  </div>
                )}
              </div>

              {/* Milestones */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Milestones
                </p>
                {goal.milestones.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => handleToggleMilestone(goal.id, ms.id, ms.isCompleted)}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-1.5 text-left text-sm transition-colors hover:bg-slate-100 cursor-pointer"
                  >
                    {ms.isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[#64748B]" />
                    )}
                    <span className={ms.isCompleted ? 'text-[#64748B] line-through' : ''}>
                      {ms.title}
                    </span>
                  </button>
                ))}
                <div className="flex gap-2 pt-1">
                  <Input
                    value={milestoneInputs[goal.id] || ''}
                    onChange={(e) =>
                      setMilestoneInputs((prev) => ({
                        ...prev,
                        [goal.id]: e.target.value,
                      }))
                    }
                    placeholder="Add milestone…"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleAddMilestone(goal.id)}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent title={editingGoal ? 'Edit Goal' : 'Create 2027 Goal'}>
          <form onSubmit={handleSaveGoal} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Title</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Read 24 Books in 2027"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Category</label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GoalCategory)}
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
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Status</label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as GoalStatus)}
                >
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Year</label>
                <Input
                  type="number"
                  min="2025"
                  max="2035"
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Quarter</label>
                <Select
                  value={targetQuarter}
                  onChange={(e) => setTargetQuarter(e.target.value)}
                >
                  <option value="">Any</option>
                  <option value="1">Q1</option>
                  <option value="2">Q2</option>
                  <option value="3">Q3</option>
                  <option value="4">Q4</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Month</label>
                <Select
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(e.target.value)}
                >
                  <option value="">Any</option>
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                    <option key={m} value={m}>
                      Month {m}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Current Value
                </label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Target Value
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
                  Unit
                </label>
                <Input
                  value={metricUnit}
                  onChange={(e) => setMetricUnit(e.target.value)}
                  placeholder="books"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Deadline</label>
              <Input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Description</label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : editingGoal ? 'Save Changes' : 'Create Goal'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Goal"
        description="Linked tasks will remain in your task list, unlinked from this goal."
        confirmLabel="Delete"
        onConfirm={handleDeleteGoal}
      />
    </div>
  );
}
