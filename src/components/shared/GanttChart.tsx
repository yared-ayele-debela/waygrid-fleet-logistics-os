import { cn } from '@/lib/cn';

export interface GanttBar {
  id: string;
  label: string;
  sublabel?: string;
  startHour: number; // 0 to totalHours
  durationHours: number;
  variant?: 'brand' | 'lime' | 'amber' | 'rose' | 'sky';
  progressPct?: number;
}

export interface GanttRow {
  id: string;
  title: string;
  subtitle?: string;
  bars: GanttBar[];
}

export interface GanttChartProps {
  rows: GanttRow[];
  startHour?: number;
  endHour?: number;
  currentHour?: number;
  columnLabels?: string[];
  onBarClick?: (bar: GanttBar, row: GanttRow) => void;
  className?: string;
}

const BAR_STYLES: Record<NonNullable<GanttBar['variant']>, string> = {
  brand:
    'bg-brand-600/90 text-white border-brand-700 hover:bg-brand-700',
  lime:
    'bg-lime-400 text-slate-950 border-lime-500 hover:bg-lime-500',
  amber:
    'bg-amber-400 text-slate-950 border-amber-500 hover:bg-amber-500',
  rose:
    'bg-rose-500 text-white border-rose-600 hover:bg-rose-600',
  sky:
    'bg-sky-500 text-white border-sky-600 hover:bg-sky-600',
};

export function GanttChart({
  rows,
  startHour = 6,
  endHour = 22,
  currentHour = 13.5,
  columnLabels,
  onBarClick,
  className,
}: GanttChartProps) {
  const totalHours = Math.max(1, endHour - startHour);
  const resolvedColumns =
    columnLabels && columnLabels.length > 0
      ? columnLabels
      : Array.from(
          { length: totalHours },
          (_, i) => `${String(startHour + i).padStart(2, '0')}:00`,
        );
  const showNowMarker = currentHour >= startHour && currentHour <= endHour;
  const nowPct = ((currentHour - startHour) / totalHours) * 100;

  return (
    <div className={cn('haulora-card overflow-hidden', className)}>
      <div className="scrollbar-thin overflow-x-auto">
        <div className="min-w-[760px]">
          {/* Time Header */}
          <div className="grid grid-cols-[180px_1fr] border-b border-border bg-subtle/60">
            <div className="border-r border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
              Truck / Bay Schedule
            </div>
            <div className="relative flex items-center">
              {resolvedColumns.map((label, idx) => (
                <div
                  key={`${label}-${idx}`}
                  className="flex-1 border-r border-border/50 px-2 py-2.5 text-center text-[11px] font-medium text-muted"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Rows */}
          <div className="relative divide-y divide-border/80">
            {rows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[180px_1fr] items-center hover:bg-subtle/30"
              >
                <div className="border-r border-border px-4 py-3">
                  <p className="truncate text-xs font-semibold text-ink">{row.title}</p>
                  {row.subtitle && (
                    <p className="truncate text-[11px] text-muted">{row.subtitle}</p>
                  )}
                </div>

                <div className="relative h-14">
                  {/* Grid Lines */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex"
                  >
                    {resolvedColumns.map((label, idx) => (
                      <div
                        key={`${label}-${idx}`}
                        className="flex-1 border-r border-dashed border-border/50"
                      />
                    ))}
                  </div>

                  {/* Current Time Line */}
                  {showNowMarker && (
                    <div
                      aria-hidden="true"
                      style={{ left: `${nowPct}%` }}
                      className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-brand-600/80"
                    />
                  )}

                  {/* Bars */}
                  {row.bars.map((bar) => {
                    const clampedStart = Math.max(startHour, bar.startHour);
                    const clampedEnd = Math.min(endHour, bar.startHour + bar.durationHours);
                    if (clampedEnd <= clampedStart) return null;

                    const leftPct = ((clampedStart - startHour) / totalHours) * 100;
                    const widthPct = ((clampedEnd - clampedStart) / totalHours) * 100;
                    const variant = bar.variant ?? 'brand';

                    return (
                      <button
                        key={bar.id}
                        type="button"
                        onClick={() => onBarClick?.(bar, row)}
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.max(widthPct, 4)}%`,
                        }}
                        title={`${bar.label}${bar.sublabel ? ` — ${bar.sublabel}` : ''}`}
                        className={cn(
                          'absolute top-2 bottom-2 z-20 flex flex-col justify-center overflow-hidden rounded-xl border px-2.5 text-left shadow-sm transition-all',
                          BAR_STYLES[variant],
                        )}
                      >
                        <span className="truncate text-xs font-semibold leading-tight">
                          {bar.label}
                        </span>
                        {bar.sublabel && (
                          <span className="truncate text-[10px] opacity-85">
                            {bar.sublabel}
                          </span>
                        )}
                        {typeof bar.progressPct === 'number' && (
                          <span
                            aria-hidden="true"
                            className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-black/15"
                          >
                            <span
                              className="block h-full rounded-full bg-white/80"
                              style={{ width: `${Math.min(100, Math.max(0, bar.progressPct))}%` }}
                            />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
