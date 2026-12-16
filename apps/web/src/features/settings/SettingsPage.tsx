import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Clock, Download, LogOut, Palette, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatDisplayDate } from '@/lib/date';
import {
  applyUiPreferences,
  extractUiPreferences,
  type DateFormatPreference,
  type ThemePreference,
  type TimeFormatPreference,
} from '@/lib/preferences';
import type { UserSession } from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, PasswordInput, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export function SettingsPage() {
  const { user, logout, refetchUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const initialUi = React.useMemo(
    () => extractUiPreferences(user?.preferences?.dashboardLayout),
    [user?.preferences?.dashboardLayout],
  );

  const [fullName, setFullName] = React.useState(user?.fullName || '');
  const [currencyCode, setCurrencyCode] = React.useState(
    user?.preferences?.currencyCode || 'INR',
  );
  const [locale, setLocale] = React.useState(user?.preferences?.locale || 'en-IN');
  const [timezone, setTimezone] = React.useState(
    user?.preferences?.timezone || 'Asia/Kolkata',
  );
  const [weekStartsOn, setWeekStartsOn] = React.useState(
    String(user?.preferences?.weekStartsOn ?? 0),
  );

  const [theme, setTheme] = React.useState<ThemePreference>(initialUi.theme);
  const [dateFormat, setDateFormat] = React.useState<DateFormatPreference>(initialUi.dateFormat);
  const [timeFormat, setTimeFormat] = React.useState<TimeFormatPreference>(initialUi.timeFormat);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState<boolean>(
    initialUi.notificationsEnabled,
  );
  const [browserPermission, setBrowserPermission] = React.useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');

  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletePassword, setDeletePassword] = React.useState('');
  const [deleteConfirm, setDeleteConfirm] = React.useState('');

  const { data: sessions } = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () =>
      api.get<{ data: UserSession[] }>('/auth/sessions').then((r) => r.data),
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nextUi = {
        theme,
        dateFormat,
        timeFormat,
        notificationsEnabled,
      };
      await api.patch('/users/me', { fullName });
      await api.patch('/users/me/preferences', {
        currencyCode,
        locale,
        timezone,
        weekStartsOn: Number(weekStartsOn),
        dashboardLayout: {
          ...(user?.preferences?.dashboardLayout || {}),
          uiPreferences: nextUi,
        },
      });
      applyUiPreferences(nextUi);
      await refetchUser();
      notify('Profile & preferences updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update settings', 'error');
    }
  };

  const handleThemeQuickSelect = async (nextTheme: ThemePreference) => {
    setTheme(nextTheme);
    const nextUi = {
      theme: nextTheme,
      dateFormat,
      timeFormat,
      notificationsEnabled,
    };
    applyUiPreferences(nextUi);
    try {
      await api.patch('/users/me/preferences', {
        dashboardLayout: {
          ...(user?.preferences?.dashboardLayout || {}),
          uiPreferences: nextUi,
        },
      });
      await refetchUser();
      notify(`Theme set to ${nextTheme}`);
    } catch {
      notify('Applied locally; click Save Preferences to sync', 'error');
    }
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      notify('Browser notifications are not supported in this browser', 'error');
      return;
    }
    const result = await Notification.requestPermission();
    setBrowserPermission(result);
    if (result === 'granted') {
      setNotificationsEnabled(true);
      notify('Browser notifications enabled');
    } else {
      notify(`Notification permission: ${result}`, 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated and other sessions revoked');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Password change failed', 'error');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await api.delete(`/auth/sessions/${sessionId}`);
    await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    notify('Session revoked');
  };

  const handleExport = async () => {
    const data = await api.get<Record<string, unknown>>('/users/me/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'life-planner-2027-export.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Account data exported');
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.delete('/users/me', {
        password: deletePassword,
        confirmation: deleteConfirm,
      });
      queryClient.clear();
      navigate('/login');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Account deletion failed', 'error');
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Settings &amp; Security
          </h1>
          <p className="text-sm text-[#64748B]">
            Manage your profile, appearance, date/time, notifications, active sessions, and account lifecycle.
          </p>
        </div>
        <Button variant="outline" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
      </div>

      {/* Appearance & Theme */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#6D28D9]" />
            <span>Appearance &amp; Theme</span>
          </CardTitle>
          <Badge tone="violet" className="capitalize">
            {theme}
          </Badge>
        </CardHeader>
        <div className="grid grid-cols-3 gap-3">
          {(['light', 'dark', 'system'] as ThemePreference[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => void handleThemeQuickSelect(opt)}
              aria-pressed={theme === opt}
              className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize transition-colors cursor-pointer ${
                theme === opt
                  ? 'border-[#6D28D9] bg-[#6D28D9]/10 text-[#6D28D9]'
                  : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#172033]'
              }`}
            >
              {opt} Mode
            </button>
          ))}
        </div>
      </Card>

      {/* Profile, Regional, Date/Time & Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#38BDF8]" />
            <span>Profile, Date &amp; Time, and Notification Preferences</span>
          </CardTitle>
        </CardHeader>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-fullname" className="mb-1 block text-xs font-medium text-[#64748B]">
                Full Name
              </label>
              <Input
                id="settings-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="settings-timezone" className="mb-1 block text-xs font-medium text-[#64748B]">
                Timezone
              </label>
              <Input
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="settings-currency" className="mb-1 block text-xs font-medium text-[#64748B]">
                Currency
              </label>
              <Select
                id="settings-currency"
                value={currencyCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setCurrencyCode(code);
                  if (code === 'INR') setLocale('en-IN');
                  else if (code === 'USD') setLocale('en-US');
                  else if (code === 'GBP') setLocale('en-GB');
                }}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </Select>
            </div>
            <div>
              <label htmlFor="settings-weekstart" className="mb-1 block text-xs font-medium text-[#64748B]">
                Week Starts On
              </label>
              <Select
                id="settings-weekstart"
                value={weekStartsOn}
                onChange={(e) => setWeekStartsOn(e.target.value)}
              >
                <option value="0">Sunday</option>
                <option value="1">Monday</option>
              </Select>
            </div>
            <div>
              <label htmlFor="settings-dateformat" className="mb-1 block text-xs font-medium text-[#64748B]">
                Date Format
              </label>
              <Select
                id="settings-dateformat"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatPreference)}
              >
                <option value="d MMM yyyy">16 Dec 2026 (d MMM yyyy)</option>
                <option value="dd/MM/yyyy">16/12/2026 (DD/MM/YYYY)</option>
                <option value="MM/dd/yyyy">12/16/2026 (MM/DD/YYYY)</option>
                <option value="yyyy-MM-dd">2026-12-16 (YYYY-MM-DD)</option>
              </Select>
            </div>
            <div>
              <label htmlFor="settings-timeformat" className="mb-1 block text-xs font-medium text-[#64748B]">
                Time Format
              </label>
              <Select
                id="settings-timeformat"
                value={timeFormat}
                onChange={(e) => setTimeFormat(e.target.value as TimeFormatPreference)}
              >
                <option value="12h">12-hour (2:30 PM)</option>
                <option value="24h">24-hour (14:30)</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <label className="flex items-center gap-2.5 text-sm font-medium text-[#172033] cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#6D28D9]"
              />
              <Bell className="h-4 w-4 text-[#6D28D9]" />
              <span>Enable in-app notifications &amp; reminders</span>
            </label>
            <div className="flex items-center gap-2">
              <Badge tone={browserPermission === 'granted' ? 'mint' : 'slate'}>
                Browser: {browserPermission}
              </Badge>
              {browserPermission !== 'granted' && browserPermission !== 'unsupported' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRequestBrowserNotifications}
                >
                  Allow Browser Alerts
                </Button>
              )}
            </div>
          </div>

          <Button type="submit">Save Preferences</Button>
        </form>
      </Card>

      {/* Change Password & Active Sessions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#6D28D9]" />
              <span>Change Password</span>
            </CardTitle>
          </CardHeader>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <PasswordInput
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              aria-label="Current password"
            />
            <PasswordInput
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 10 characters)"
              aria-label="New password"
            />
            <Button type="submit" variant="outline">
              Update Password
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Sessions</CardTitle>
          </CardHeader>
          <div className="space-y-2">
            {(sessions || []).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#172033]">
                    {s.deviceName || 'Web Browser'}
                  </p>
                  <p className="text-[#64748B]">
                    Active {formatDisplayDate(s.lastActiveAt)}
                  </p>
                </div>
                {s.isCurrent ? (
                  <Badge tone="mint">Current</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRevokeSession(s.id)}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Data Export & Account Deletion */}
      <Card>
        <CardHeader>
          <CardTitle>Data Privacy &amp; Lifecycle</CardTitle>
        </CardHeader>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export All Data (JSON)
          </Button>
          <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </div>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent
          title="Delete Account Permanently"
          description="This action cannot be undone. All your planner data will be permanently deleted."
        >
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Enter Password
              </label>
              <PasswordInput
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Type DELETE to confirm
              </label>
              <Input
                required
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive">
                Confirm Deletion
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
