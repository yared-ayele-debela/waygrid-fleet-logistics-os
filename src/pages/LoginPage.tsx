import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { DEMO_USERS, useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';
import { ROLE_LABELS } from '@/config/permissions';
import { DEMO_ROLES_ENABLED } from '@/config/features';
import { applyLaravelValidationErrors } from '@/api/errors';
import type { UserRole } from '@/types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  remember: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const loginAsDemoRole = useAuthStore((s) => s.loginAsDemoRole);
  const addToast = useUIStore((s) => s.addToast);

  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? '/app';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: DEMO_ROLES_ENABLED ? DEMO_USERS.admin.email : '',
      password: DEMO_ROLES_ENABLED ? 'password' : '',
      remember: true,
    },
  });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    try {
      await login(values.email, values.password);
      addToast({
        title: 'Welcome back to Waygrid',
        description: 'Operations workspace authenticated via Sanctum.',
        variant: 'success',
      });
      navigate(from, { replace: true });
    } catch (err) {
      const mapped = applyLaravelValidationErrors(err, setError);
      if (!mapped) {
        setFormError(
          err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.',
        );
      }
    }
  };

  const quickLoginRole = async (role: UserRole) => {
    if (!DEMO_ROLES_ENABLED) return;
    setFormError(null);
    setDemoLoadingRole(role);
    try {
      await loginAsDemoRole(role);
      addToast({
        title: `Signed in as ${ROLE_LABELS[role]}`,
        description: `Active user: ${DEMO_USERS[role].name}`,
        variant: 'success',
      });
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Demo login failed. Ensure Laravel API is running.',
      );
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 flex items-center justify-center">
      <div className="haulora-shell w-full max-w-4xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="bg-brand-600 p-8 text-white lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/Waygrid.jpeg"
                alt="Waygrid logo"
                width={40}
                height={40}
                className="h-10 w-10 rounded-2xl object-cover ring-2 ring-white/25"
              />
              <span className="text-xl font-bold tracking-tight">Waygrid</span>
            </div>

            <h1 className="mt-8 text-2xl font-bold leading-snug">
              Unified Fleet Management &amp; Logistics Operations
            </h1>
            <p className="mt-3 text-sm text-brand-100 leading-relaxed">
              Orchestrate European and US freight corridors, visual trailer bay loading, real-time GPS telemetry, and preventive maintenance in one workspace.
            </p>
          </div>

          <div className="mt-8 rounded-2xl bg-white/10 p-4 backdrop-blur-sm space-y-2 text-xs">
            <p className="font-semibold text-lime-300">Live Fleet API Snapshot</p>
            <p className="text-brand-100">• 30 EU &amp; US vehicles with MySQL telemetry</p>
            <p className="text-brand-100">• 100 cross-border &amp; interstate shipments</p>
            <p className="text-brand-100">• 4 Sanctum + Spatie RBAC roles</p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 lg:col-span-7 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-ink">Sign in to Waygrid</h2>
          <p className="mt-1 text-sm text-muted">
            {DEMO_ROLES_ENABLED
              ? 'Enter your operator credentials or use a one-click seeded role below.'
              : 'Enter your operator credentials to access your fleet workspace.'}
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-ink">
                Work Email
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  {...register('email')}
                  className="haulora-input pl-10"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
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

            <label className="inline-flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                {...register('remember')}
                className="rounded border-border text-brand-600 focus:ring-brand-500"
              />
              Keep me signed in on this workstation
            </label>

            <button
              type="submit"
              disabled={isSubmitting || demoLoadingRole !== null}
              className="haulora-btn-primary w-full py-2.5"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* One-Click Demo RBAC Roles (dev / explicitly enabled only) */}
          {DEMO_ROLES_ENABLED && (
            <div className="mt-6 border-t border-border pt-5">
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                <ShieldCheck className="h-4 w-4 text-brand-600" />
                Quick Demo Sign-In by Role (password: password)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['admin', 'fleet_manager', 'dispatcher', 'driver'] as UserRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    disabled={demoLoadingRole !== null || isSubmitting}
                    onClick={() => void quickLoginRole(role)}
                    className="rounded-xl border border-border bg-subtle/60 px-3 py-2 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/50 dark:hover:bg-brand-950/30 disabled:opacity-60"
                  >
                    <p className="text-xs font-bold text-ink">
                      {demoLoadingRole === role ? 'Signing in...' : ROLE_LABELS[role]}
                    </p>
                    <p className="truncate text-[11px] text-muted">{DEMO_USERS[role].email}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
