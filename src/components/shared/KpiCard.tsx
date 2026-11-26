import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: number;
    label?: string;
    positiveIsGood?: boolean;
  };
  icon?: ReactNode;
  accent?: 'brand' | 'lime' | 'amber' | 'rose' | 'neutral';
  onClick?: () => void;
  className?: string;
}

const ACCENT_ICON_STYLES: Record<NonNullable<KpiCardProps['accent']>, string> = {
  brand: 'bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300',
  lime: 'bg-lime-100 text-lime-700 dark:bg-lime-950/70 dark:text-lime-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  neutral: 'bg-subtle text-ink',
};

export function KpiCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  accent = 'brand',
  onClick,
  className,
}: KpiCardProps) {
  const isPositive = (trend?.value ?? 0) >= 0;
  const positiveIsGood = trend?.positiveIsGood ?? true;
  const isGood = isPositive ? positiveIsGood : !positiveIsGood;

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'haulora-card p-5 text-left w-full',
        onClick && 'haulora-card-interactive cursor-pointer',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted truncate">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              ACCENT_ICON_STYLES[accent],
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {(trend || subtitle) && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                isGood
                  ? 'bg-lime-100 text-lime-800 dark:bg-lime-950/70 dark:text-lime-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
              )}
            >
              {isPositive ? (
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
              )}
              {isPositive ? '+' : ''}
              {trend.value.toFixed(1)}%
            </span>
          )}
          {(trend?.label || subtitle) && (
            <span className="text-xs text-muted truncate">{trend?.label ?? subtitle}</span>
          )}
        </div>
      )}
    </Wrapper>
  );
}
