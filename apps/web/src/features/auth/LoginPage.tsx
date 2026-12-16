import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api-client';
import { useAuth } from '@/app/auth-context';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { refetchUser } = useAuth();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/login', values);
      await refetchUser();
      navigate('/');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="aurora-canvas flex min-h-screen items-center justify-center px-4 py-10">
      <div className="luxe-card card-3d w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6D28D9] via-[#38BDF8] to-[#34D399] font-serif-editorial text-lg font-bold text-white shadow-md">
            27
          </div>
          <div>
            <h1 className="font-serif-editorial text-2xl font-semibold text-[#172033]">
              Welcome Back
            </h1>
            <p className="font-script-accent text-sm text-[#6D28D9]">
              2027 Digital Life Planner · Life Edition
            </p>
          </div>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium text-[#64748B]">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="claire@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-[#64748B]">
              Password
            </label>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="••••••••••"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <Sparkles className="h-4 w-4" />
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          New to Digital Life Planner 2027?{' '}
          <Link to="/register" className="font-semibold text-[#6D28D9] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
