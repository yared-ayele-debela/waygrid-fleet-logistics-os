import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';
import { submitLead } from '@/api/leads';
import { applyLaravelValidationErrors } from '@/api/errors';

const demoFormSchema = z.object({
  name: z.string().min(2, 'Please enter your full name'),
  email: z.string().email('Please enter a valid work email'),
  company: z.string().min(2, 'Company name is required'),
  fleetSize: z.string().min(1, 'Select your fleet size'),
  message: z.string().max(1000, 'Message must be under 1,000 characters').optional(),
});

type DemoFormValues = z.infer<typeof demoFormSchema>;

export interface DemoModalProps {
  open: boolean;
  selectedPlan?: string;
  onClose: () => void;
}

export function DemoModal({ open, selectedPlan, onClose }: DemoModalProps) {
  const { demoModal } = LANDING_CONTENT;
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DemoFormValues>({
    resolver: zodResolver(demoFormSchema),
    defaultValues: {
      name: '',
      email: '',
      company: '',
      fleetSize: '16-50',
      message: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    setSubmitError(null);
    reset({
      name: '',
      email: '',
      company: '',
      fleetSize: '16-50',
      message: selectedPlan ? `Interested in the ${selectedPlan} plan.` : '',
    });
  }, [open, selectedPlan, reset]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const onSubmit = async (values: DemoFormValues) => {
    setSubmitError(null);
    try {
      await submitLead({
        type: 'demo',
        name: values.name,
        email: values.email,
        company: values.company,
        fleetSize: values.fleetSize,
        message: values.message,
        plan: selectedPlan,
      });
      setSubmitted(true);
    } catch (err) {
      const mapped = applyLaravelValidationErrors(err, setError);
      if (!mapped) {
        setSubmitError(
          err instanceof Error ? err.message : 'Unable to submit request. Please try again.',
        );
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      {/* Dialog Card */}
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-shell sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="demo-modal-title" className="text-xl font-bold tracking-tight text-ink">
              {demoModal.title}
            </h2>
            <p className="mt-1 text-sm text-muted">{demoModal.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-subtle text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-lime-300 bg-lime-50/70 p-6 text-center dark:border-lime-900 dark:bg-lime-950/30">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime-400 text-slate-950">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-ink">{demoModal.successTitle}</h3>
            <p className="mt-2 text-sm text-muted">{demoModal.successMessage}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="demo-name" className="block text-xs font-semibold text-ink">
                  Full name *
                </label>
                <input
                  id="demo-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Elena Rostova"
                  {...register('name')}
                  className="haulora-input mt-1"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="demo-email" className="block text-xs font-semibold text-ink">
                  Work email *
                </label>
                <input
                  id="demo-email"
                  type="email"
                  autoComplete="email"
                  placeholder="elena@nordfreight.eu"
                  {...register('email')}
                  className="haulora-input mt-1"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="demo-company" className="block text-xs font-semibold text-ink">
                  Company *
                </label>
                <input
                  id="demo-company"
                  type="text"
                  autoComplete="organization"
                  placeholder="NordFreight Logistics"
                  {...register('company')}
                  className="haulora-input mt-1"
                />
                {errors.company && (
                  <p className="mt-1 text-xs text-rose-600">{errors.company.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="demo-fleet-size" className="block text-xs font-semibold text-ink">
                  Fleet size *
                </label>
                <select
                  id="demo-fleet-size"
                  {...register('fleetSize')}
                  className="haulora-input mt-1"
                >
                  {demoModal.fleetSizes.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {errors.fleetSize && (
                  <p className="mt-1 text-xs text-rose-600">{errors.fleetSize.message}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="demo-message" className="block text-xs font-semibold text-ink">
                What would you like to see? (optional)
              </label>
              <textarea
                id="demo-message"
                rows={3}
                placeholder="Trailer bay planning, ELD integration, or multi-depot dispatch..."
                {...register('message')}
                className="haulora-input mt-1 resize-none"
              />
              {errors.message && (
                <p className="mt-1 text-xs text-rose-600">{errors.message.message}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="haulora-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-950"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isSubmitting ? 'Sending...' : 'Request demo'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
