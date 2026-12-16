import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatDisplayDate, formatTimeShort, toDateKey } from '@/lib/date';
import type { CalendarFeedItem } from '@/types/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

type CalendarView = 'month' | 'week' | 'day' | 'agenda' | 'year';

export function CalendarPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [cursor, setCursor] = React.useState(() => new Date());
  const [view, setView] = React.useState<CalendarView>('month');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  // New event form state
  const [title, setTitle] = React.useState('');
  const [date, setDate] = React.useState(() => toDateKey());
  const [startTime, setStartTime] = React.useState('09:00');
  const [endTime, setEndTime] = React.useState('10:00');
  const [location, setLocation] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [recurrenceRule, setRecurrenceRule] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const rangeStart =
    view === 'year'
      ? new Date(cursor.getFullYear(), 0, 1)
      : startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
  const rangeEnd =
    view === 'year'
      ? new Date(cursor.getFullYear(), 11, 31, 23, 59, 59)
      : endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['calendar', 'feed', toDateKey(rangeStart), toDateKey(rangeEnd)],
    queryFn: () =>
      api
        .get<{ data: CalendarFeedItem[] }>(
          `/calendar/feed?from=${encodeURIComponent(rangeStart.toISOString())}&to=${encodeURIComponent(rangeEnd.toISOString())}`,
        )
        .then((r) => r.data),
  });

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/calendar/events', {
        title,
        location: location || undefined,
        description: description || undefined,
        startAt: new Date(`${date}T${startTime}:00`).toISOString(),
        endAt: new Date(`${date}T${endTime}:00`).toISOString(),
        recurrenceRule: recurrenceRule || undefined,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['calendar'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      notify('Event created');
      setTitle('');
      setLocation('');
      setDescription('');
      setRecurrenceRule('');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create event', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/calendar/events/${deleteId}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['calendar'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      notify('Event deleted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete event', 'error');
    } finally {
      setDeleteId(null);
    }
  };

  const items = data || [];
  const monthDays = eachDayOfInterval({
    start: startOfWeek(startOfMonth(cursor)),
    end: endOfWeek(endOfMonth(cursor)),
  });
  const weekDays = eachDayOfInterval({
    start: startOfWeek(cursor),
    end: addDays(startOfWeek(cursor), 6),
  });

  const itemsForDay = (d: Date) => {
    const key = toDateKey(d);
    return items.filter((item) => item.startAt.slice(0, 10) === key);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Calendar &amp; Events
          </h1>
          <p className="text-sm text-[#64748B]">
            Unified single-source feed of events, dated tasks, milestones, and habits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => subMonths(c, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[130px] text-center text-sm font-semibold text-[#172033]">
            {view === 'year' ? cursor.getFullYear() : format(cursor, 'MMMM yyyy')}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor((c) => addMonths(c, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button onClick={() => setModalOpen(true)} size="sm">
            <Plus className="h-4 w-4" /> New Event
          </Button>
        </div>
      </div>

      {/* View Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {(['month', 'week', 'day', 'agenda', 'year'] as CalendarView[]).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold capitalize cursor-pointer ${
              view === v
                ? 'bg-[#6D28D9] text-white'
                : 'bg-white text-[#64748B] hover:bg-slate-100'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load calendar'}
          onRetry={() => refetch()}
        />
      ) : view === 'month' ? (
        <>
          {/* Mobile Week Strip + Agenda (<640px) */}
          <div className="space-y-3 sm:hidden">
            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((d) => (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => setCursor(d)}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-xs ${
                    isSameDay(d, cursor)
                      ? 'bg-[#6D28D9] font-bold text-white'
                      : 'bg-white text-[#172033]'
                  }`}
                >
                  <span>{format(d, 'EEEEE')}</span>
                  <span className="tabular-nums">{d.getDate()}</span>
                </button>
              ))}
            </div>
            <Card interactive={false}>
              <h3 className="mb-3 text-sm font-semibold text-[#172033]">
                {formatDisplayDate(cursor)}
              </h3>
              {itemsForDay(cursor).length === 0 ? (
                <p className="text-sm text-[#64748B]">Nothing scheduled for this day.</p>
              ) : (
                <div className="space-y-2">
                  {itemsForDay(cursor).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#172033]">{item.title}</p>
                        <p className="text-xs text-[#64748B]">{item.type}</p>
                      </div>
                      <Badge tone="sky">{item.isAllDay ? 'All day' : formatTimeShort(item.startAt)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Desktop/Tablet Month Grid */}
          <Card interactive={false} className="hidden overflow-hidden p-3 sm:block">
            <div className="grid grid-cols-7 border-b border-slate-100 pb-2 text-center text-xs font-semibold text-[#64748B]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 pt-2">
              {monthDays.map((day) => {
                const dayItems = itemsForDay(day);
                const isToday = isSameDay(day, new Date());
                const inMonth = day.getMonth() === cursor.getMonth();
                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-[96px] rounded-xl border p-1.5 ${
                      inMonth ? 'border-slate-100 bg-white/80' : 'border-transparent bg-slate-50/40'
                    }`}
                  >
                    <div className="mb-1 flex justify-end">
                      <span
                        className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? 'bg-[#6D28D9] text-white' : 'text-[#172033]'
                        }`}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayItems.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="truncate rounded-md bg-[#38BDF8]/18 px-1.5 py-0.5 text-[11px] font-medium text-[#172033]"
                          title={item.title}
                        >
                          {item.title}
                        </div>
                      ))}
                      {dayItems.length > 3 && (
                        <p className="px-1 text-[10px] font-medium text-[#64748B]">
                          +{dayItems.length - 3} more
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      ) : view === 'week' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((day) => (
            <Card key={day.toISOString()} className="p-3">
              <p className="mb-2 text-xs font-semibold text-[#64748B]">
                {format(day, 'EEE d')}
              </p>
              <div className="space-y-1.5">
                {itemsForDay(day).map((item) => (
                  <div key={item.id} className="rounded-lg bg-slate-50 p-2 text-xs">
                    <p className="font-medium text-[#172033]">{item.title}</p>
                    <p className="text-[11px] text-[#64748B] capitalize">{item.type}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : view === 'day' ? (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-serif-editorial text-lg font-semibold">
              {formatDisplayDate(cursor)}
            </h3>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setCursor((c) => addDays(c, -1))}>
                Prev Day
              </Button>
              <Button size="sm" variant="outline" onClick={() => setCursor((c) => addDays(c, 1))}>
                Next Day
              </Button>
            </div>
          </div>
          {itemsForDay(cursor).length === 0 ? (
            <EmptyState title="No items for this day" description="Add an event or task to populate your day." />
          ) : (
            <div className="space-y-2">
              {itemsForDay(cursor).map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <div>
                    <p className="font-medium text-[#172033]">{item.title}</p>
                    <p className="text-xs text-[#64748B]">
                      {item.isAllDay ? 'All day' : formatTimeShort(item.startAt)} · {item.type}
                    </p>
                  </div>
                  {item.type === 'event' && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete event"
                      onClick={() => setDeleteId(item.sourceId)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : view === 'agenda' ? (
        <Card>
          {items.length === 0 ? (
            <EmptyState
              title="No scheduled items in this window"
              description="Create an event or schedule a task to see it here."
              actionLabel="New Event"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172033]">
                      {item.title}
                    </p>
                    <p className="tabular-nums text-xs text-[#64748B]">
                      {formatDisplayDate(item.startAt)} ·{' '}
                      {item.isAllDay ? 'All day' : formatTimeShort(item.startAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="sky">{item.type}</Badge>
                    {item.type === 'event' && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete event"
                        onClick={() => setDeleteId(item.sourceId)}
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, mIdx) => {
            const monthDate = new Date(cursor.getFullYear(), mIdx, 1);
            const monthKey = format(monthDate, 'yyyy-MM');
            const count = items.filter((i) => i.startAt.startsWith(monthKey)).length;
            return (
              <Card
                key={mIdx}
                onClick={() => {
                  setCursor(monthDate);
                  setView('month');
                }}
                className="cursor-pointer"
              >
                <p className="font-serif-editorial text-base font-semibold text-[#172033]">
                  {format(monthDate, 'MMMM')}
                </p>
                <p className="tabular-nums mt-1 text-xs text-[#64748B]">
                  {count} scheduled items
                </p>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Event Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent title="Create Calendar Event">
          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Title</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Design Review with Studio"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Start</label>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">End</label>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Location</label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Video Call"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Recurrence</label>
                <Select
                  value={recurrenceRule}
                  onChange={(e) => setRecurrenceRule(e.target.value)}
                >
                  <option value="">Does not repeat</option>
                  <option value="FREQ=DAILY">Daily</option>
                  <option value="FREQ=WEEKLY">Weekly</option>
                  <option value="FREQ=MONTHLY">Monthly</option>
                </Select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Description</label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Event'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete Event"
        description="Are you sure you want to remove this calendar event?"
        confirmLabel="Delete"
        onConfirm={handleDeleteEvent}
      />
    </div>
  );
}
