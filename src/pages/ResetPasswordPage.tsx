import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import { authApi } from '@/api/authApi';
import { ApiError, applyLaravelValidationErrors } from '@/api/errors';

const resetPasswordSchema = z
  .object({
    email: z.string().trim().email('Enter a valid work email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    passwordConfirmation: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: 'Passwords do not match',
    path: ['passwordConfirmation'],
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const initialEmail = searchParams.get('email')?.trim() ?? '';

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email: initialEmail,
      password: '',
      passwordConfirmation: '',
    },
  });

  const onSubmit = async (values: ResetPasswordValues) => {
    setErrorMessage(null);
    try {
      const res = await authApi.resetPassword({
        token,
        email: values.email,
        password: values.password,
        passwordConfirmation: values.passwordConfirmation,
      });
      setServerMessage(res.message);
      setIsSuccess(true);
    } catch (err) {
      const mapped = applyLaravelValidationErrors(err, setError, {
        password_confirmation: 'passwordConfirmation',
      });

      if (err instanceof ApiError && (err.code === 'PASSWORD_RESET_FAILED' || err.errors.token)) {
        setErrorMessage(err.errors.token?.[0] ?? err.message);
      } else if (!mapped) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to reset password. Please try again.',
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 flex items-center justify-center">
      <div className="haulora-shell w-full max-w-md p-8">
        <div className="flex items-center gap-2.5">
          <img
            src="/Waygrid.jpeg"
            alt="Waygrid logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-2xl object-cover shadow-pill"
          />
          <span className="text-lg font-bold tracking-tight text-ink">Waygrid</span>
        </div>

        {!token ? (
          <div className="mt-6 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-ink">Invalid reset link</h1>
            <p className="text-sm text-muted">
              This password reset link is missing a valid security token or has expired. Request a new recovery link to continue.
            </p>
            <Link to="/forgot-password" className="haulora-btn-primary w-full mt-2">
              Request New Reset Link
            </Link>
            <div className="pt-1 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand-600"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </div>
          </div>
        ) : isSuccess ? (
          <div className="mt-6 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-ink">Password updated</h1>
            <p className="text-sm text-muted">
              {serverMessage ??
                'Your password has been reset. You can now sign in with your new credentials.'}
            </p>
            <Link to="/login" className="haulora-btn-primary w-full mt-2">
              Continue to Sign In
            </Link>
          </div>
        ) : (
          <div className="mt-6">
            <h1 className="text-xl font-bold text-ink">Choose a new password</h1>
            <p className="mt-1 text-sm text-muted">
              Enter a new password of at least 8 characters for your Waygrid operator account.
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-semibold text-ink">
                  Work Email
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@haulora.io"
                    {...register('email')}
                    className="haulora-input pl-10"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reset-password" className="block text-xs font-semibold text-ink">
                  New Password
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    {...register('password')}
                    className="haulora-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-password-confirmation"
                  className="block text-xs font-semibold text-ink"
                >
                  Confirm New Password
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="reset-password-confirmation"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    {...register('passwordConfirmation')}
                    className="haulora-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.passwordConfirmation && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.passwordConfirmation.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="haulora-btn-primary w-full py-2.5"
              >
                {isSubmitting ? 'Resetting password...' : 'Reset Password'}
              </button>
            </form>

            <div className="mt-5 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand-600"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
