export type ThemePreference = 'light' | 'dark' | 'system';
export type DateFormatPreference = 'd MMM yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
export type TimeFormatPreference = '12h' | '24h';

export interface UiPreferences {
  theme: ThemePreference;
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  notificationsEnabled: boolean;
}

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  theme: 'light',
  dateFormat: 'd MMM yyyy',
  timeFormat: '12h',
  notificationsEnabled: true,
};

const STORAGE_KEY = 'dlp_ui_preferences';

export function extractUiPreferences(dashboardLayout: unknown): UiPreferences {
  if (dashboardLayout && typeof dashboardLayout === 'object' && 'uiPreferences' in dashboardLayout) {
    const raw = (dashboardLayout as { uiPreferences?: Partial<UiPreferences> }).uiPreferences;
    if (raw && typeof raw === 'object') {
      return {
        theme: raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : 'light',
        dateFormat:
          raw.dateFormat === 'dd/MM/yyyy' ||
          raw.dateFormat === 'MM/dd/yyyy' ||
          raw.dateFormat === 'yyyy-MM-dd'
            ? raw.dateFormat
            : 'd MMM yyyy',
        timeFormat: raw.timeFormat === '24h' ? '24h' : '12h',
        notificationsEnabled: raw.notificationsEnabled ?? true,
      };
    }
  }
  return getStoredUiPreferences();
}

export function getStoredUiPreferences(): UiPreferences {
  if (typeof window === 'undefined') return DEFAULT_UI_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_UI_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
      dateFormat:
        parsed.dateFormat === 'dd/MM/yyyy' ||
        parsed.dateFormat === 'MM/dd/yyyy' ||
        parsed.dateFormat === 'yyyy-MM-dd'
          ? parsed.dateFormat
          : 'd MMM yyyy',
      timeFormat: parsed.timeFormat === '24h' ? '24h' : '12h',
      notificationsEnabled: parsed.notificationsEnabled ?? true,
    };
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

export function saveStoredUiPreferences(prefs: UiPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyUiPreferences(prefs: UiPreferences): void {
  saveStoredUiPreferences(prefs);
  if (typeof document === 'undefined') return;
  const resolvedTheme =
    prefs.theme === 'system' && typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : prefs.theme;
  document.documentElement.setAttribute('data-theme', resolvedTheme);
}
