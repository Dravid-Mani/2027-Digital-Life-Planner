import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import type { AnalyticsOverview } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';

export function AnalyticsPage() {
  const { user } = useAuth();
  const [preset, setPreset] = React.useState<'2027' | 'q1' | 'month'>('2027');
  const currency = user?.preferences?.currencyCode || 'INR';
  const locale = user?.preferences?.locale || 'en-IN';

  const range = React.useMemo(() => {
    const now = new Date();
    if (preset === 'q1') return { from: '2027-01-01', to: '2027-03-31' };
    if (preset === 'month') {
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const last = new Date(y, now.getMonth() + 1, 0).getDate();
      return { from: `${y}-${m}-01`, to: `${y}-${m}-${last}` };
    }
    return { from: '2027-01-01', to: '2027-12-31' };
  }, [preset]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['analytics', range.from, range.to],
    queryFn: () =>
      api
        .get<{ data: AnalyticsOverview }>(
          `/analytics/overview?from=${range.from}&to=${range.to}`,
        )
        .then((r) => r.data),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (error || !data) return <ErrorBanner message="Failed to load analytics" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Life Analytics
          </h1>
          <p className="text-sm text-[#64748B]">
            Real database-computed insights across tasks, goals, habits, finances, and mood.
          </p>
        </div>
        <Select
          aria-label="Date range"
          className="w-44"
          value={preset}
          onChange={(e) => setPreset(e.target.value as '2027' | 'q1' | 'month')}
        >
          <option value="2027">2027 Full Year</option>
          <option value="q1">2027 Q1</option>
          <option value="month">Current Month</option>
        </Select>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Task Completion</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-[#6D28D9]">
            {data.productivity.completionRatePercent}%
          </p>
          <p className="tabular-nums text-xs text-[#64748B]">
            {data.productivity.completedTasks} / {data.productivity.totalTasks} tasks
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Avg Goal Progress</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-[#F472B6]">
            {data.goals.averageProgressPercent}%
          </p>
          <p className="tabular-nums text-xs text-[#64748B]">
            {data.goals.completedGoals} / {data.goals.totalGoals} completed
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Habit Consistency</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-[#34D399]">
            {data.habits.averageConsistencyPercent}%
          </p>
          <p className="tabular-nums text-xs text-[#64748B]">
            {data.habits.totalHabits} active habits
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Savings Rate</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-[#38BDF8]">
            {data.finance.savingsRatePercent}%
          </p>
          <p className="tabular-nums text-xs text-[#64748B]">
            Net {formatCurrency(data.finance.netSavings, currency, locale)}
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tasks Created vs. Completed</CardTitle>
          </CardHeader>
          {data.productivity.monthlySeries.length === 0 ? (
            <p className="text-sm text-[#64748B]">No task activity in this date range.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.productivity.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="created" name="Created" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Income vs. Expenses</CardTitle>
          </CardHeader>
          {data.finance.monthlySeries.length === 0 ? (
            <p className="text-sm text-[#64748B]">No financial transactions in this date range.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.finance.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(Number(val), currency, locale)} />
                  <Bar dataKey="income" name="Income" fill="#34D399" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#F472B6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Mood Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Journal Mood Distribution</CardTitle>
          <Badge tone="violet">{data.mood.totalEntries} entries</Badge>
        </CardHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Object.entries(data.mood.distribution).map(([moodKey, count]) => (
            <div key={moodKey} className="rounded-xl bg-slate-50 p-3 text-center">
              <p className="text-xs font-semibold text-[#64748B]">{moodKey}</p>
              <p className="tabular-nums mt-1 text-xl font-bold text-[#172033]">{count}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
