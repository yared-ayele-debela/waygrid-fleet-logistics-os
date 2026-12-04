import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Boxes,
  Fuel,
  Kanban,
  MapPin,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { LANDING_CONTENT, type FeatureItem } from '@/content/landing';
import { cn } from '@/lib/cn';

const FEATURE_ICONS: Record<FeatureItem['id'], typeof Boxes> = {
  'load-planning': Boxes,
  dispatch: Kanban,
  tracking: MapPin,
  'fleet-drivers': Users,
  maintenance: Wrench,
  'fuel-analytics': Fuel,
};

function FeatureMiniVisual({ id }: { id: FeatureItem['id'] }) {
  switch (id) {
    case 'load-planning':
      return (
        <div className="mt-5 rounded-2xl border border-border bg-subtle/60 p-3.5">
          <div className="grid grid-cols-5 gap-1.5">
            {[
              { code: 'A1', pct: 86, tone: 'bg-brand-600/15 border-brand-300 text-brand-800 dark:text-brand-200' },
              { code: 'A2', pct: 92, tone: 'bg-lime-500/15 border-lime-400 text-lime-800 dark:text-lime-200' },
              { code: 'A3', pct: 78, tone: 'bg-brand-600/15 border-brand-300 text-brand-800 dark:text-brand-200' },
              { code: 'A4', pct: 104, tone: 'bg-rose-500/15 border-rose-400 text-rose-700 dark:text-rose-200' },
              { code: 'A5', pct: 0, tone: 'border-dashed border-border bg-card text-muted' },
            ].map((b) => (
              <div key={b.code} className={cn('rounded-xl border p-2 text-center', b.tone)}>
                <p className="font-mono text-[10px] font-bold">{b.code}</p>
                <p className="mt-0.5 text-[10px] font-semibold">{b.pct}%</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px]">
            <span className="text-muted">Axle balance: 51% rear / 49% front</span>
            <span className="font-bold text-lime-700 dark:text-lime-300">Balanced</span>
          </div>
        </div>
      );

    case 'dispatch':
      return (
        <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-subtle/60 p-3">
          {[
            { col: 'Unassigned', count: 4, card: 'USA-88412', chip: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' },
            { col: 'Assigned', count: 9, card: 'EUR-40219', chip: 'bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300' },
            { col: 'En route', count: 16, card: 'NYK-LDN', chip: 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300' },
          ].map((c) => (
            <div key={c.col} className="rounded-xl bg-card p-2 border border-border/80">
              <div className="flex items-center justify-between text-[10px] font-semibold text-muted">
                <span className="truncate">{c.col}</span>
                <span>{c.count}</span>
              </div>
              <div className={cn('mt-2 rounded-lg px-2 py-1 font-mono text-[10px] font-bold', c.chip)}>
                {c.card}
              </div>
            </div>
          ))}
        </div>
      );

    case 'tracking':
      return (
        <div className="relative mt-5 h-28 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-brand-50 via-card to-lime-50 p-3 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/40">
          <svg
            viewBox="0 0 260 90"
            className="h-full w-full"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="52" cy="54" r="24" fill="#7C3AED" fillOpacity="0.12" stroke="#7C3AED" strokeDasharray="3 3" />
            <circle cx="212" cy="34" r="20" fill="#84CC16" fillOpacity="0.16" stroke="#65A30D" strokeDasharray="3 3" />
            <path d="M52 54 C 102 22, 152 68, 212 34" stroke="#6D28D9" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="52" cy="54" r="4.5" fill="#6D28D9" />
            <circle cx="142" cy="48" r="6" fill="#84CC16" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="212" cy="34" r="4.5" fill="#0F172A" />
          </svg>
          <span className="absolute bottom-2.5 right-3 rounded-full bg-card/95 px-2.5 py-0.5 text-[10px] font-bold text-ink shadow-sm border border-border">
            82 km/h · ETA 14:20
          </span>
        </div>
      );

    case 'fleet-drivers':
      return (
        <div className="mt-5 space-y-2 rounded-2xl border border-border bg-subtle/60 p-3.5">
          {[
            { plate: 'NL-482-HL', driver: 'Lucas Meyer · CE', hos: '41.5 / 56h', ok: true },
            { plate: 'US-IL-209', driver: 'Maya Brooks · CDL-A', hos: '38.0 / 60h', ok: true },
          ].map((row) => (
            <div
              key={row.plate}
              className="flex items-center justify-between rounded-xl border border-border/80 bg-card px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] font-bold text-brand-700 dark:text-brand-300">
                  {row.plate}
                </span>
                <span className="text-muted">{row.driver}</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                <ShieldCheck className="h-3 w-3" />
                {row.hos}
              </span>
            </div>
          ))}
        </div>
      );

    case 'maintenance':
      return (
        <div className="mt-5 space-y-2 rounded-2xl border border-border bg-subtle/60 p-3">
          <div className="flex items-center justify-between rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-[11px] dark:border-amber-900 dark:bg-amber-950/40">
            <span className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Insurance expires in 14d
            </span>
            <span className="font-mono font-bold text-amber-800 dark:text-amber-300">DE-719</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-[11px]">
            <span className="font-medium text-ink">Brake Service · WO-2026</span>
            <span className="rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
              Scheduled
            </span>
          </div>
        </div>
      );

    case 'fuel-analytics':
      return (
        <div className="mt-5 rounded-2xl border border-border bg-subtle/60 p-3.5">
          <div className="flex items-end gap-2 h-16">
            {[42, 48, 44, 51, 46, 84, 43].map((height, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className={cn(
                    'w-full rounded-t-md',
                    i === 5 ? 'bg-rose-500' : 'bg-brand-600/80',
                  )}
                  style={{ height: `${height}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-muted">Avg $0.54 / km</span>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              1 anomaly flagged
            </span>
          </div>
        </div>
      );
  }
}

export function FeatureGrid() {
  const { features } = LANDING_CONTENT;

  return (
    <section id="features" className="scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {features.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {features.heading}
          </h2>
          <p className="mt-3 text-base text-muted">{features.subheading}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.items.map((item, idx) => {
            const Icon = FEATURE_ICONS[item.id];
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className={cn(
                  'flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-card transition-all hover:border-brand-300 hover:shadow-card-hover',
                  item.span === 'wide' && 'lg:col-span-2',
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-muted">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                </div>

                <FeatureMiniVisual id={item.id} />
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
