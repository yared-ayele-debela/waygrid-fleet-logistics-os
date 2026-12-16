import { cn } from '@/lib/cn';

export type StatusVariant =
  | 'success'
  | 'brand'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

export interface StatusBadgeProps {
  label?: string;
  status?: string;
  variant?: StatusVariant;
  dot?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const STATUS_TO_VARIANT: Record<string, StatusVariant> = {
  active: 'success',
  delivered: 'success',
  completed: 'success',
  done: 'success',
  loaded: 'success',
  available: 'success',
  ok: 'success',
  in_transit: 'brand',
  en_route: 'brand',
  driving: 'brand',
  assigned: 'brand',
  in_progress: 'brand',
  express: 'brand',
  loading: 'info',
  planning: 'info',
  scheduled: 'info',
  on_duty: 'info',
  queued: 'neutral',
  unassigned: 'neutral',
  idle: 'neutral',
  off_duty: 'neutral',
  standard: 'neutral',
  open: 'warning',
  maintenance: 'warning',
  due_soon: 'warning',
  on_leave: 'warning',
  warning: 'warning',
  medium: 'warning',
  delayed: 'danger',
  overdue: 'danger',
  out_of_service: 'danger',
  critical: 'danger',
  high: 'danger',
  suspended: 'danger',
};

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  success:
    'bg-lime-100 text-lime-800 border-lime-300/80 dark:bg-lime-950/70 dark:text-lime-300 dark:border-lime-800/70',
  brand:
    'bg-brand-100 text-brand-800 border-brand-200 dark:bg-brand-950/70 dark:text-brand-300 dark:border-brand-800/70',
  warning:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/70',
  danger:
    'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/70',
  info:
    'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800/70',
  neutral:
    'bg-subtle text-muted border-border',
};

const DOT_CLASSES: Record<StatusVariant, string> = {
  success: 'bg-lime-500',
  brand: 'bg-brand-600',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
  neutral: 'bg-slate-400',
};

function prettifyStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function StatusBadge({
  label,
  status,
  variant,
  dot = true,
  size = 'sm',
  className,
}: StatusBadgeProps) {
  const normalizedKey = (status ?? '').toLowerCase().trim();
  const resolvedVariant: StatusVariant = variant ?? STATUS_TO_VARIANT[normalizedKey] ?? 'neutral';
  const text = label ?? (status ? prettifyStatus(status) : 'Unknown');

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs',
        VARIANT_CLASSES[resolvedVariant],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[resolvedVariant])}
        />
      )}
      {text}
    </span>
  );
}
