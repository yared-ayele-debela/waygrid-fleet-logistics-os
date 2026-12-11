import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface StepItem {
  id: string;
  title: string;
  subtitle?: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentStep: number;
  onStepClick?: (index: number) => void;
  className?: string;
}

export function Stepper({ steps, currentStep, onStepClick, className }: StepperProps) {
  return (
    <nav aria-label="Progress" className={cn('w-full', className)}>
      <ol className="flex flex-wrap items-center gap-2 sm:gap-4">
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const clickable = Boolean(onStepClick && index <= currentStep);

          return (
            <li key={step.id} className="flex flex-1 items-center gap-2 min-w-[120px]">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onStepClick?.(index)}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'group flex items-center gap-2.5 text-left transition-opacity',
                  clickable ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all',
                    isCompleted && 'bg-lime-400 text-slate-950',
                    isCurrent && 'bg-brand-600 text-white shadow-pill ring-4 ring-brand-100 dark:ring-brand-950',
                    !isCompleted && !isCurrent && 'border border-border bg-subtle text-muted',
                  )}
                >
                  {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block text-xs font-semibold truncate',
                      isCurrent ? 'text-brand-700 dark:text-brand-300' : 'text-ink',
                    )}
                  >
                    {step.title}
                  </span>
                  {step.subtitle && (
                    <span className="block text-[11px] text-muted truncate">
                      {step.subtitle}
                    </span>
                  )}
                </span>
              </button>

              {index < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    'hidden h-0.5 flex-1 rounded-full sm:block',
                    isCompleted ? 'bg-lime-400' : 'bg-border',
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
