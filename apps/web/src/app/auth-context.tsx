import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { applyUiPreferences, extractUiPreferences } from '@/lib/preferences';
import type { UserProfile } from '@/types/api';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => api.get<{ data: UserProfile }>('/auth/me').then((r) => r.data),
    retry: false,
    staleTime: 60_000,
  });

  React.useEffect(() => {
    if (data?.preferences) {
      const uiPrefs = extractUiPreferences(data.preferences.dashboardLayout);
      applyUiPreferences(uiPrefs);
    }
  }, [data?.preferences]);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (data?.preferences) {
        const uiPrefs = extractUiPreferences(data.preferences.dashboardLayout);
        if (uiPrefs.theme === 'system') {
          applyUiPreferences(uiPrefs);
        }
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [data?.preferences]);

  const logout = React.useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      queryClient.clear();
    }
  }, [queryClient]);

  const refetchUser = React.useCallback(async () => {
    await refetch();
  }, [refetch]);

  return (
    <AuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        logout,
        refetchUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="aurora-canvas flex min-h-screen items-center justify-center">
        <div className="luxe-card flex items-center gap-3 rounded-2xl px-6 py-4">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#6D28D9] border-t-transparent" />
          <span className="text-sm font-medium text-[#172033]">
            Loading your 2027 planner…
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
