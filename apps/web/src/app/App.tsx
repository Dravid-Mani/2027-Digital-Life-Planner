import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ProtectedRoute } from '@/app/auth-context';
import { ToastProvider } from '@/components/ui/toast';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { YearlyPlannerPage } from '@/features/planner/YearlyPlannerPage';
import { MonthlyPlannerPage } from '@/features/planner/MonthlyPlannerPage';
import { WeeklyPlannerPage } from '@/features/planner/WeeklyPlannerPage';
import { DailyPlannerPage } from '@/features/planner/DailyPlannerPage';
import { TasksPage } from '@/features/tasks/TasksPage';
import { GoalsPage } from '@/features/goals/GoalsPage';
import { HabitsPage } from '@/features/habits/HabitsPage';
import { FinancePage } from '@/features/finance/FinancePage';
import { NotesPage } from '@/features/notes/NotesPage';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="planner/yearly" element={<YearlyPlannerPage />} />
                <Route path="planner/monthly" element={<MonthlyPlannerPage />} />
                <Route path="planner/weekly" element={<WeeklyPlannerPage />} />
                <Route path="planner/daily" element={<DailyPlannerPage />} />
                <Route path="tasks" element={<TasksPage />} />
                <Route path="goals" element={<GoalsPage />} />
                <Route path="habits" element={<HabitsPage />} />
                <Route path="finance" element={<FinancePage />} />
                <Route path="notes" element={<NotesPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
