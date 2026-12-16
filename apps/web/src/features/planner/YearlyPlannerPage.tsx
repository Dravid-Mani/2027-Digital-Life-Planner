import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowUpRight, Compass, Plus, Target } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import type { FinanceSummary, Goal, PlannerReview } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

interface YearlyObjectiveItem {
  text: string;
  month: number | null;
}

function normalizeObjectives(raw: unknown): YearlyObjectiveItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return { text: item, month: null };
      if (item && typeof item === 'object' && 'text' in item) {
        const obj = item as { text?: unknown; month?: unknown };
        return {
          text: String(obj.text || ''),
          month: typeof obj.month === 'number' ? obj.month : null,
        };
      }
      return null;
    })
    .filter((item): item is YearlyObjectiveItem => Boolean(item && item.text.trim()));
}

export function YearlyPlannerPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [year, setYear] = React.useState(2027);

  const currency = user?.preferences?.currencyCode || 'INR';
  const locale = user?.preferences?.locale || 'en-IN';

  const { data: review, isLoading: revLoading, error: revError, refetch } = useQuery({
    queryKey: ['planners', 'YEAR', String(year)],
    queryFn: () =>
      api
        .get<{ data: PlannerReview | null }>(`/planners/reviews?scope=YEAR&periodKey=${year}`)
        .then((r) => r.data),
  });

  const { data: goals } = useQuery({
    queryKey: ['goals', year],
    queryFn: () =>
      api.get<{ data: Goal[] }>(`/goals?year=${year}`).then((r) => r.data),
  });

  const { data: financeSummary } = useQuery({
    queryKey: ['finance', 'summary', year],
    queryFn: () =>
      api.get<{ data: FinanceSummary }>(`/finance/summary?year=${year}`).then((r) => r.data),
  });

  const [focusStatement, setFocusStatement] = React.useState('');
  const [reflectionText, setReflectionText] = React.useState('');
  const [objectives, setObjectives] = React.useState<YearlyObjectiveItem[]>([]);
  const [newObjective, setNewObjective] = React.useState('');
  const [newObjectiveMonth, setNewObjectiveMonth] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setFocusStatement(review?.focusStatement || '');
    setReflectionText(review?.reflectionText || '');
    setObjectives(normalizeObjectives(review?.objectives));
  }, [review]);

  const handleSave = async (nextObjectives = objectives) => {
    setSaving(true);
    try {
      await api.put('/planners/reviews', {
        scopeType: 'YEAR',
        periodKey: String(year),
        focusStatement,
        reflectionText,
        objectives: nextObjectives,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['planners', 'YEAR', String(year)] }),
        queryClient.invalidateQueries({ queryKey: ['planners'] }),
      ]);
      notify(`${year} Yearly Plan saved`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjective.trim()) return;
    const next: YearlyObjectiveItem[] = [
      ...objectives,
      {
        text: newObjective.trim(),
        month: newObjectiveMonth ? Number(newObjectiveMonth) : null,
      },
    ];
    setObjectives(next);
    setNewObjective('');
    setNewObjectiveMonth('');
    await handleSave(next);
  };

  const handleAllocateObjectiveMonth = async (idx: number, monthValue: string) => {
    const next = objectives.map((obj, i) =>
      i === idx ? { ...obj, month: monthValue ? Number(monthValue) : null } : obj,
    );
    setObjectives(next);
    await handleSave(next);
  };

  if (revLoading) return <LoadingSkeleton rows={4} />;
  if (revError) return <ErrorBanner message="Failed to load yearly planner" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Yearly Planner — {year}
          </h1>
          <p className="text-sm text-[#64748B]">
            Annual theme, 12-month objective &amp; goal allocation, financial targets, and year-end review.
          </p>
        </div>
        <Select
          aria-label="Select year"
          className="w-32"
          value={String(year)}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {[2026, 2027, 2028, 2029, 2030].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </div>

      {/* Annual Theme & Financial Target */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#6D28D9]" />
              <span>Annual Theme &amp; Year-End Review</span>
            </CardTitle>
            <Button size="sm" onClick={() => handleSave()} disabled={saving}>
              {saving ? 'Saving…' : 'Save Review'}
            </Button>
          </CardHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Word / Theme of {year}
              </label>
              <Input
                value={focusStatement}
                onChange={(e) => setFocusStatement(e.target.value)}
                placeholder="e.g., Steadiness, depth, and intentional growth"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Year-End Reflection
              </label>
              <Textarea
                rows={3}
                value={reflectionText}
                onChange={(e) => setReflectionText(e.target.value)}
                placeholder="Capture wins, lessons learned, and milestones…"
              />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Annual Financial Snapshot</CardTitle>
            <Badge tone="mint">{year}</Badge>
          </CardHeader>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-[#64748B]">Income</span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(financeSummary?.totalIncome || 0, currency, locale)}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-[#64748B]">Expenses</span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(financeSummary?.totalExpenses || 0, currency, locale)}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#34D399]/15 px-3 py-2">
              <span className="font-medium text-[#172033]">Net Savings</span>
              <span className="tabular-nums font-bold text-[#172033]">
                {formatCurrency(financeSummary?.netSavings || 0, currency, locale)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Yearly Objectives */}
      <Card>
        <CardHeader>
          <CardTitle>Yearly Objectives &amp; Monthly Allocation</CardTitle>
        </CardHeader>
        <form onSubmit={addObjective} className="mb-4 flex flex-col gap-2 sm:flex-row">
          <Input
            value={newObjective}
            onChange={(e) => setNewObjective(e.target.value)}
            placeholder="Add a key objective for this year…"
            className="flex-1"
          />
          <Select
            aria-label="Allocate objective to month"
            value={newObjectiveMonth}
            onChange={(e) => setNewObjectiveMonth(e.target.value)}
            className="sm:w-44"
          >
            <option value="">All Year (Unassigned)</option>
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={m}>
                {format(new Date(year, m - 1, 1), 'MMMM')}
              </option>
            ))}
          </Select>
          <Button type="submit" size="sm">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </form>
        {objectives.length === 0 ? (
          <p className="text-sm text-[#64748B]">No yearly objectives added yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {objectives.map((obj, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm"
              >
                <span className="min-w-0 flex-1 font-medium text-[#172033]">{obj.text}</span>
                <div className="flex items-center gap-2">
                  <Select
                    aria-label={`Month for ${obj.text}`}
                    className="h-8 min-h-[34px] w-32 text-xs"
                    value={obj.month ? String(obj.month) : ''}
                    onChange={(e) => void handleAllocateObjectiveMonth(idx, e.target.value)}
                  >
                    <option value="">All Year</option>
                    {Array.from({ length: 12 }, (_, mIdx) => mIdx + 1).map((m) => (
                      <option key={m} value={m}>
                        {format(new Date(year, m - 1, 1), 'MMM')}
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => {
                      const next = objectives.filter((_, i) => i !== idx);
                      setObjectives(next);
                      void handleSave(next);
                    }}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 12-Month Overview Grid (clickable to open Monthly Planner) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, mIdx) => {
          const monthNum = mIdx + 1;
          const quarter = Math.ceil(monthNum / 3);
          const monthGoals = (goals || []).filter(
            (g) => g.targetMonth === monthNum || (!g.targetMonth && g.targetQuarter === quarter),
          );
          const monthObjectives = objectives.filter((o) => o.month === monthNum);

          return (
            <Card
              key={monthNum}
              className="flex flex-col justify-between transition-colors hover:border-[#6D28D9]/40"
            >
              <div>
                <CardHeader>
                  <button
                    type="button"
                    onClick={() => navigate(`/planner/monthly?year=${year}&month=${monthNum}`)}
                    className="group flex items-center gap-1.5 text-left cursor-pointer"
                  >
                    <CardTitle className="font-serif-editorial group-hover:text-[#6D28D9]">
                      {format(new Date(year, mIdx, 1), 'MMMM')}
                    </CardTitle>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#6D28D9]" />
                  </button>
                  <Badge tone="coral">Q{quarter}</Badge>
                </CardHeader>

                {monthGoals.length === 0 && monthObjectives.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No goals or objectives allocated</p>
                ) : (
                  <div className="space-y-1.5">
                    {monthObjectives.map((obj, oIdx) => (
                      <div
                        key={`obj-${oIdx}`}
                        className="rounded-lg bg-[#6D28D9]/8 px-2.5 py-1.5 text-xs font-medium text-[#6D28D9]"
                      >
                        {obj.text}
                      </div>
                    ))}
                    {monthGoals.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex items-center gap-1.5 truncate font-medium text-[#172033]">
                          <Target className="h-3 w-3 shrink-0 text-[#F472B6]" />
                          <span className="truncate">{g.title}</span>
                        </span>
                        <span className="tabular-nums text-[#64748B]">{g.progressPercent}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => navigate(`/planner/monthly?year=${year}&month=${monthNum}`)}
                  className="text-xs font-semibold text-[#6D28D9] hover:underline cursor-pointer"
                >
                  Open {format(new Date(year, mIdx, 1), 'MMM')} Planner →
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
