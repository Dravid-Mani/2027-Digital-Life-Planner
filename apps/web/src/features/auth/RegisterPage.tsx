import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus } from 'lucide-react';
import { api } from '@/lib/api-client';
import { useAuth } from '@/app/auth-context';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput, Select } from '@/components/ui/input';

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    currencyCode: z.string().length(3),
    timezone: z.string().min(1),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { refetchUser } = useAuth();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      currencyCode: 'INR',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const { confirmPassword: _confirm, ...payload } = values;
      void _confirm;
      await api.post('/auth/register', {
        ...payload,
        locale: values.currencyCode === 'INR' ? 'en-IN' : 'en-US',
      });
      await refetchUser();
      navigate('/');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="aurora-canvas flex min-h-screen items-center justify-center px-4 py-10">
      <div className="luxe-card card-3d w-full max-w-md rounded-3xl p-8">
        <div className="mb-6">
          <h1 className="font-serif-editorial text-2xl font-semibold text-[#172033]">
            Begin Your 2027
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Plan Smart · Stay Productive · Achieve Goals · Live Better
          </p>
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
            <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-[#64748B]">
              Full Name
            </label>
            <Input id="fullName" placeholder="Claire Bennett" {...register('fullName')} />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-[#64748B]">
              Email
            </label>
            <Input
              id="reg-email"
              type="email"
              placeholder="claire@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-[#64748B]">
              Password (minimum 10 characters)
            </label>
            <PasswordInput
              id="reg-password"
              autoComplete="new-password"
              placeholder="At least 10 characters"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm-password" className="mb-1 block text-xs font-medium text-[#64748B]">
              Confirm Password
            </label>
            <PasswordInput
              id="reg-confirm-password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="currencyCode" className="mb-1 block text-xs font-medium text-[#64748B]">
                Currency
              </label>
              <Select id="currencyCode" {...register('currencyCode')}>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </Select>
            </div>
            <div>
              <label htmlFor="timezone" className="mb-1 block text-xs font-medium text-[#64748B]">
                Timezone
              </label>
              <Input id="timezone" {...register('timezone')} />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <UserPlus className="h-4 w-4" />
            {isSubmitting ? 'Creating account…' : 'Create Account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#6D28D9] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
