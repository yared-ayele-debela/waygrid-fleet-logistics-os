import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { authApi } from '@/api/authApi';
import { applyLaravelValidationErrors } from '@/api/errors';

const resetSchema = z.object({
  email: z.string().email('Enter a valid work email address'),
});

type ResetValues = z.infer<typeof resetSchema>;

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: ResetValues) => {
    setErrorMessage(null);
    try {
      const res = await authApi.forgotPassword(values.email);
      setServerMessage(res.message);
      setSubmittedEmail(values.email);
    } catch (err) {
      if (!applyLaravelValidationErrors(err, setError)) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to process reset request.',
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

        {submittedEmail ? (
          <div className="mt-6 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-ink">Reset link dispatched</h1>
            <p className="text-sm text-muted">
              {serverMessage ??
                `If an account exists for ${submittedEmail}, a password recovery link has been sent.`}
            </p>
            <Link to="/login" className="haulora-btn-primary w-full mt-2">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <div className="mt-6">
            <h1 className="text-xl font-bold text-ink">Reset your password</h1>
            <p className="mt-1 text-sm text-muted">
              Enter the email linked to your Waygrid operator account and we&apos;ll send reset instructions.
            </p>

            {errorMessage && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700"
              >
                {errorMessage}
              </p>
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
                    placeholder="name@haulora.io"
                    {...register('email')}
                    className="haulora-input pl-10"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="haulora-btn-primary w-full py-2.5"
              >
                {isSubmitting ? 'Sending...' : 'Send Reset Link'}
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
