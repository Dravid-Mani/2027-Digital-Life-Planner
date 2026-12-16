import * as React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Flame,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  Target,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatDisplayDate, getGreeting } from '@/lib/date';
import { QuickAddModal } from './QuickAddModal';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, accent: 'text-[#38BDF8]' },
  { to: '/calendar', label: 'Calendar', icon: Calendar, accent: 'text-[#38BDF8]' },
  { to: '/planner/yearly', label: 'Yearly Planner', icon: Compass, accent: 'text-[#F472B6]' },
  { to: '/planner/monthly', label: 'Monthly Planner', icon: CalendarRange, accent: 'text-[#38BDF8]' },
  { to: '/planner/weekly', label: 'Weekly Planner', icon: CalendarDays, accent: 'text-[#34D399]' },
  { to: '/planner/daily', label: 'Daily Planner', icon: Sparkles, accent: 'text-[#FBBF24]' },
  { to: '/tasks', label: 'To-Do List', icon: CheckSquare, accent: 'text-[#FBBF24]' },
  { to: '/goals', label: 'Goals', icon: Target, accent: 'text-[#F472B6]' },
  { to: '/habits', label: 'Habits', icon: Flame, accent: 'text-[#34D399]' },
  { to: '/finance', label: 'Financial Planner', icon: Wallet, accent: 'text-[#34D399]' },
  { to: '/notes', label: 'Notes & Journal', icon: FileText, accent: 'text-[#F472B6]' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, accent: 'text-[#38BDF8]' },
  { to: '/settings', label: 'Settings', icon: Settings, accent: 'text-slate-300' },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = React.useState(false);
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [isOnline, setIsOnline] = React.useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  React.useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickAddOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  const { data: searchResults } = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: () =>
      api
        .get<{
          data: {
            tasks: Array<{ id: string; title: string }>;
            events: Array<{ id: string; title: string }>;
            goals: Array<{ id: string; title: string }>;
            notes: Array<{ id: string; title: string }>;
          };
        }>(`/search?q=${encodeURIComponent(searchQuery.trim())}&limit=12`)
        .then((r) => r.data),
    enabled: searchQuery.trim().length >= 2,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api
        .get<{
          data: {
            unreadCount: number;
            items: Array<{
              id: string;
              title: string;
              body: string;
              readAt: string | null;
              linkPath?: string | null;
            }>;
          };
        }>('/notifications')
        .then((r) => r.data),
  });

  const handleMarkNotifRead = async (id: string, linkPath?: string | null) => {
    await api.patch(`/notifications/${id}/read`);
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    setNotifOpen(false);
    if (linkPath) navigate(linkPath);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const firstName = user?.fullName?.split(' ')[0] || 'Planner';
  const initials = (user?.fullName || 'LP')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="aurora-canvas min-h-screen text-[#172033]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#6D28D9] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Dark-Aurora Sidebar */}
        <aside
          aria-label="Primary navigation"
          className={`aurora-sidebar sticky top-0 hidden h-screen shrink-0 flex-col justify-between text-white transition-all duration-200 lg:flex ${
            collapsed ? 'w-[76px]' : 'w-[244px]'
          }`}
        >
          <div className="flex flex-col overflow-y-auto px-3 py-5">
            <div className="mb-5 flex items-center justify-between px-2">
              {!collapsed && (
                <Link to="/" className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#6D28D9] via-[#38BDF8] to-[#34D399] font-serif-editorial text-sm font-bold text-white shadow-md">
                    27
                  </div>
                  <div>
                    <p className="font-serif-editorial text-sm font-semibold leading-none text-white">
                      Life Planner
                    </p>
                    <p className="font-script-accent text-xs text-[#38BDF8]">
                      2027 · Life Edition
                    </p>
                  </div>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-[#6D28D9] text-white shadow-md shadow-[#6D28D9]/30'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${item.accent}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="tile-3d flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] px-3 text-sm font-semibold text-white shadow-lg cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {!collapsed && <span>Quick Add</span>}
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {!isOnline && (
            <div className="flex items-center justify-center gap-2 bg-[#FBBF24] px-4 py-2 text-xs font-semibold text-[#172033]">
              <WifiOff className="h-4 w-4" />
              <span>You are currently offline. Viewing cached shell; changes require a connection.</span>
            </div>
          )}

          {/* Top Header */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] transition-colors">
            <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <div className="min-w-0">
                <p className="font-serif-editorial truncate text-lg font-semibold text-[var(--text-main)] sm:text-xl">
                  {getGreeting()}, {firstName}
                </p>
                <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                  {formatDisplayDate(new Date(), 'EEEE, d MMMM yyyy')}
                </p>
              </div>

              {/* Global Search */}
              <div className="relative hidden max-w-md flex-1 md:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks, events, goals, notes…"
                  aria-label="Global search"
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-main)] placeholder:text-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-[#6D28D9]"
                />
                {searchQuery.trim().length >= 2 && searchResults && (
                  <div className="absolute left-0 right-0 top-12 z-40 max-h-80 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-xl">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                      <span>Search Results</span>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {[
                      ...searchResults.tasks.map((t) => ({ ...t, kind: 'Task', to: '/tasks' })),
                      ...searchResults.events.map((ev) => ({ ...ev, kind: 'Event', to: '/calendar' })),
                      ...searchResults.goals.map((g) => ({ ...g, kind: 'Goal', to: '/goals' })),
                      ...searchResults.notes.map((n) => ({ ...n, kind: 'Note', to: '/notes' })),
                    ].length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--text-secondary)]">No matching items found.</p>
                    ) : (
                      <div className="space-y-1">
                        {[
                          ...searchResults.tasks.map((t) => ({ ...t, kind: 'Task', to: '/tasks' })),
                          ...searchResults.events.map((ev) => ({ ...ev, kind: 'Event', to: '/calendar' })),
                          ...searchResults.goals.map((g) => ({ ...g, kind: 'Goal', to: '/goals' })),
                          ...searchResults.notes.map((n) => ({ ...n, kind: 'Note', to: '/notes' })),
                        ].map((item) => (
                          <button
                            key={`${item.kind}-${item.id}`}
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              navigate(item.to);
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <span className="truncate font-medium text-[var(--text-main)]">
                              {item.title}
                            </span>
                            <span className="ml-2 shrink-0 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                              {item.kind}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-main)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <Bell className="h-4 w-4" />
                    {(notifData?.unreadCount ?? 0) > 0 && (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F472B6]" />
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xl">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold text-[var(--text-main)]">
                          Notifications
                        </span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {notifData?.unreadCount ?? 0} unread
                        </span>
                      </div>
                      {!notifData?.items.length ? (
                        <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                          You are all caught up.
                        </p>
                      ) : (
                        <div className="max-h-64 space-y-2 overflow-y-auto">
                          {notifData.items.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleMarkNotifRead(n.id, n.linkPath)}
                              className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors cursor-pointer ${
                                n.readAt ? 'bg-[var(--bg-muted)]' : 'bg-[#6D28D9]/12'
                              }`}
                            >
                              <p className="font-semibold text-[var(--text-main)]">{n.title}</p>
                              <p className="mt-0.5 text-[var(--text-secondary)]">{n.body}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <Link
                  to="/settings"
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6D28D9] text-xs font-semibold text-white">
                    {initials}
                  </div>
                  <span className="hidden text-xs font-medium text-[var(--text-main)] sm:inline">
                    {user?.fullName}
                  </span>
                </Link>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10"
          >
            <Outlet />
          </main>
        </div>
      </div>

      {/* Approved 5-Slot Mobile Bottom Navigation (<1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-header)] lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 pt-1.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-[#6D28D9]' : 'text-[#64748B]'
              }`
            }
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/calendar"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-[#6D28D9]' : 'text-[#64748B]'
              }`
            }
          >
            <Calendar className="h-5 w-5" />
            <span>Calendar</span>
          </NavLink>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick Add"
              className="tile-3d -mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6D28D9] text-white shadow-lg shadow-[#6D28D9]/35 cursor-pointer"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          <NavLink
            to="/tasks"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-[#6D28D9]' : 'text-[#64748B]'
              }`
            }
          >
            <CheckSquare className="h-5 w-5" />
            <span>Tasks</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#64748B] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-[#172033]/50 lg:hidden">
          <div className="pb-safe rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutGrid className="h-5 w-5 text-[#6D28D9]" />
                <h3 className="font-serif-editorial text-lg font-semibold text-[#172033]">
                  All Modules
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 text-sm font-medium ${
                        isActive
                          ? 'border-[#6D28D9] bg-[#6D28D9]/10 text-[#6D28D9]'
                          : 'border-slate-200 text-[#172033]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-sm font-medium text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      <QuickAddModal open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </div>
  );
}
