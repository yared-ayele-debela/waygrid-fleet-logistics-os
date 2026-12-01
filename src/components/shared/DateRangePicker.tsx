import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { format, subDays, startOfYear } from 'date-fns';
import type { DateRange } from '@/types';
import { cn } from '@/lib/cn';

export interface DateRangePickerProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
  className?: string;
}

const PRESETS: Array<{ label: string; build: () => DateRange }> = [
  {
    label: 'Last 7 days',
    build: () => ({
      from: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd'),
      label: 'Last 7 days',
    }),
  },
  {
    label: 'Last 30 days',
    build: () => ({
      from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd'),
      label: 'Last 30 days',
    }),
  },
  {
    label: 'Last 90 days',
    build: () => ({
      from: format(subDays(new Date(), 90), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd'),
      label: 'Last 90 days',
    }),
  },
  {
    label: 'Year to date',
    build: () => ({
      from: format(startOfYear(new Date()), 'yyyy-MM-dd'),
      to: format(new Date(), 'yyyy-MM-dd'),
      label: 'Year to date',
    }),
  },
];

export function DateRangePicker({ value, onChange, className }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="haulora-btn-secondary py-1.5 text-xs"
      >
        <Calendar className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
        <span>
          {value.label ?? `${value.from} – ${value.to}`}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      </button>

      {open && (
        <div className="animate-fade-in absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-border bg-card p-4 shadow-shell">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Quick Ranges
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onChange(preset.build());
                  setOpen(false);
                }}
                className={cn(
                  'rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                  value.label === preset.label
                    ? 'bg-brand-600 text-white'
                    : 'bg-subtle text-ink hover:bg-brand-100 hover:text-brand-800 dark:hover:bg-brand-950/60 dark:hover:text-brand-200',
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-4 border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Custom Range
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-xs text-muted">
                From
                <input
                  type="date"
                  value={value.from}
                  onChange={(e) =>
                    onChange({ from: e.target.value, to: value.to, label: undefined })
                  }
                  className="haulora-input mt-1 py-1 text-xs"
                />
              </label>
              <label className="text-xs text-muted">
                To
                <input
                  type="date"
                  value={value.to}
                  onChange={(e) =>
                    onChange({ from: value.from, to: e.target.value, label: undefined })
                  }
                  className="haulora-input mt-1 py-1 text-xs"
                />
              </label>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="haulora-btn-primary py-1.5 text-xs"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
