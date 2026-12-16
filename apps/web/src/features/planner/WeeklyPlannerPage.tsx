import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, eachDayOfInterval, format, getISOWeek, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { toDateKey } from '@/lib/date';
import type { CalendarFeedItem, PlannerReview } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

export function WeeklyPlannerPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const weekStartsOn = (user?.preferences?.weekStartsOn === 1 ? 1 : 0) as 0 | 1;
  const [cursor, setCursor] = React.useState(() => new Date());

  const weekStart = startOfWeek(cursor, { weekStartsOn });
  const weekEnd = addDays(weekStart, 6);
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const periodKey = `${weekStart.getFullYear()}-W${String(getISOWeek(weekStart)).padStart(2, '0')}`;

  const { data: feed, isLoading, error, refetch } = useQuery({
    queryKey: ['calendar', 'feed', 'weekly', toDateKey(weekStart)],
    queryFn: () =>
      api
        .get<{ data: CalendarFeedItem[] }>(
          `/calendar/feed?from=${encodeURIComponent(weekStart.toISOString())}&to=${encodeURIComponent(addDays(weekEnd, 1).toISOString())}`,
        )
        .then((r) => r.data),
  });

  const { data: review } = useQuery({
    queryKey: ['planners', 'WEEK', periodKey],
    queryFn: () =>
      api
        .get<{ data: PlannerReview | null }>(`/planners/reviews?scope=WEEK&periodKey=${periodKey}`)
        .then((r) => r.data),
  });

  const [focusStatement, setFocusStatement] = React.useState('');
  const [reflectionText, setReflectionText] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setFocusStatement(review?.focusStatement || '');
    setReflectionText(review?.reflectionText || '');
  }, [review]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/planners/reviews', {
        scopeType: 'WEEK',
        periodKey,
        focusStatement,
        reflectionText,
      });
      await queryClient.invalidateQueries({ queryKey: ['planners', 'WEEK', periodKey] });
      notify('Weekly review saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (error) return <ErrorBanner message="Failed to load weekly planner" onRetry={() => refetch()} />;

  const items = feed || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Weekly Planner — {periodKey}
          </h1>
          <p className="tabular-nums text-sm text-[#64748B]">
            {format(weekStart, 'd MMM')} – {format(weekEnd, 'd MMM yyyy')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addDays(c, -7))}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            This Week
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addDays(c, 7))}
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 7-Day Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-7">
        {days.map((day) => {
          const key = toDateKey(day);
          const dayItems = items.filter((i) => i.startAt.startsWith(key));
          return (
            <Card key={key} className="flex flex-col p-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    {format(day, 'EEE')}
                  </p>
                  <p className="tabular-nums text-lg font-bold text-[#172033]">
                    {day.getDate()}
                  </p>
                </div>
                <Badge tone={dayItems.length > 4 ? 'sunshine' : 'mint'}>
                  {dayItems.length}
                </Badge>
              </div>
              <div className="space-y-1.5">
                {dayItems.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Open day</p>
                ) : (
                  dayItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg bg-slate-50 p-2 text-xs text-[#172033]"
                    >
                      <p className="font-medium">{item.title}</p>
                      <p className="text-[10px] capitalize text-[#64748B]">{item.type}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Weekly Review */}
      <Card>
        <CardHeader>
          <CardTitle>Weekly Priorities &amp; Review</CardTitle>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Review'}
          </Button>
        </CardHeader>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#64748B]">
              Weekly Focus
            </label>
            <Input
              value={focusStatement}
              onChange={(e) => setFocusStatement(e.target.value)}
              placeholder="Top focus for this week…"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#64748B]">
              Weekly Reflection
            </label>
            <Textarea
              rows={3}
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
              placeholder="What went well? What needs adjustment next week?"
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
