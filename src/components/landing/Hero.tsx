import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Package,
  PlayCircle,
  Scale,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';
import { cn } from '@/lib/cn';

export interface HeroProps {
  onOpenDemo: (plan?: string) => void;
}

const DEMO_BAYS = [
  { code: 'A1', fill: 88, label: 'NYK-LDN', kg: '2,420 kg', cold: true, state: 'loaded' },
  { code: 'A2', fill: 74, label: 'CHI-DAL', kg: '1,980 kg', cold: false, state: 'loaded' },
  { code: 'A3', fill: 94, label: 'ROT-BER', kg: '2,760 kg', cold: false, state: 'loaded' },
  { code: 'A4', fill: 106, label: 'OVERLOAD', kg: '3,180 kg', cold: false, state: 'overload' },
  { code: 'A5', fill: 0, label: 'Open bay', kg: '0 kg', cold: false, state: 'empty' },
  { code: 'B1', fill: 82, label: 'HAM-MAD', kg: '2,150 kg', cold: true, state: 'loaded' },
  { code: 'B2', fill: 65, label: 'LAX-SEA', kg: '1,710 kg', cold: false, state: 'loaded' },
  { code: 'B3', fill: 91, label: 'ROT-BER', kg: '2,540 kg', cold: false, state: 'loaded' },
  { code: 'B4', fill: 79, label: 'MIA-ATL', kg: '2,090 kg', cold: false, state: 'loaded' },
  { code: 'B5', fill: 42, label: 'DEN-PHX', kg: '1,120 kg', cold: false, state: 'loaded' },
] as const;

const GANTT_BARS = [
  { truck: 'NL-482-HL', route: 'Rotterdam → Berlin', left: '8%', width: '48%', tone: 'bg-brand-600' },
  { truck: 'DE-719-HL', route: 'Hamburg → Madrid', left: '22%', width: '58%', tone: 'bg-lime-500' },
  { truck: 'US-TX-904', route: 'Chicago → Dallas', left: '14%', width: '42%', tone: 'bg-sky-500' },
];

export function Hero({ onOpenDemo }: HeroProps) {
  const { hero } = LANDING_CONTENT;

  return (
    <section
      id="top"
      className="relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pt-20"
    >
      {/* Subtle purple ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-24 -z-10 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-brand-600/20 via-brand-400/15 to-lime-400/15 blur-3xl dark:from-brand-600/25 dark:via-brand-500/10"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Centered Headline Block */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 dark:border-brand-900 dark:bg-brand-950/60 dark:text-brand-300">
            <span className="h-2 w-2 rounded-full bg-lime-500" aria-hidden="true" />
            {hero.eyebrow}
          </span>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
            {hero.headline}
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {hero.subheadline}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDemo()}
              className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white shadow-shell transition-all hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {hero.primaryCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href={hero.secondaryHref}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3.5 text-sm font-semibold text-ink shadow-card transition-colors hover:border-brand-300 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              <PlayCircle className="h-4 w-4 text-brand-600" aria-hidden="true" />
              {hero.secondaryCta}
            </a>
          </div>

          <p className="mt-4 text-xs font-medium text-muted">{hero.trustLine}</p>
        </motion.div>

        {/* Product UI Showcase Mockup floating over purple glow */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="relative mx-auto mt-12 max-w-6xl lg:mt-16"
        >
          {/* Floating Metric Pill: Active 91% */}
          <div className="hidden lg:flex items-center gap-2.5 rounded-2xl border border-lime-200 bg-card/95 px-4 py-2.5 shadow-shell backdrop-blur-sm absolute -left-5 top-12 z-20 dark:border-lime-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                {hero.floatingCards[0].label}
              </p>
              <p className="text-sm font-bold text-ink">{hero.floatingCards[0].value}</p>
            </div>
          </div>

          {/* Floating Metric Pill: +33% weight */}
          <div className="hidden lg:flex items-center gap-2.5 rounded-2xl border border-brand-200 bg-card/95 px-4 py-2.5 shadow-shell backdrop-blur-sm absolute -right-5 top-20 z-20 dark:border-brand-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                {hero.floatingCards[1].label}
              </p>
              <p className="text-sm font-bold text-brand-700 dark:text-brand-300">
                {hero.floatingCards[1].value}
              </p>
            </div>
          </div>

          {/* Floating Alert Pill: Alert: overload */}
          <div className="hidden lg:flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-card/95 px-4 py-2.5 shadow-shell backdrop-blur-sm absolute -right-4 bottom-12 z-20 dark:border-amber-800">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                {hero.floatingCards[2].label}
              </p>
              <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
                {hero.floatingCards[2].value}
              </p>
            </div>
          </div>

          {/* Main Dashboard Shell Container */}
          <div
            role="img"
            aria-label="Waygrid Trucks Management interface showing trailer bay grid, load balance meter, shipment cards, and dock Gantt chart"
            className="rounded-3xl border border-border/90 bg-card p-4 shadow-shell sm:p-6"
          >
            {/* Top Mini Pill Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-lime-400" />
                <img
                  src="/Waygrid.jpeg"
                  alt=""
                  aria-hidden="true"
                  width={20}
                  height={20}
                  className="ml-2 h-5 w-5 rounded-md object-cover"
                />
                <span className="text-xs font-bold text-ink">Waygrid OS</span>
                <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-muted">
                  Trucks Management
                </span>
              </div>

              <div className="hidden items-center gap-1 rounded-full bg-subtle p-1 text-[11px] font-semibold sm:flex">
                <span className="rounded-full px-2.5 py-1 text-muted">Dashboard</span>
                <span className="rounded-full px-2.5 py-1 text-muted">Fleet</span>
                <span className="rounded-full bg-brand-700 px-3 py-1 text-white shadow-sm">
                  Load Planning
                </span>
                <span className="rounded-full px-2.5 py-1 text-muted">Dispatch</span>
                <span className="rounded-full px-2.5 py-1 text-muted">Tracking</span>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-500" />
                NL-482-HL · Plan C2-11
              </span>
            </div>

            {/* Inner Workspace Grid */}
            <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 8 cols: Trailer Side View + Bay Grid + Status Cards */}
              <div className="space-y-4 lg:col-span-8">
                {/* Side-view Trailer Container */}
                <div className="rounded-2xl border border-border bg-subtle/60 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-ink">
                        Volvo FH16 Aero · 13.6m Curtain-Sider
                      </p>
                      <p className="text-[11px] text-muted">
                        10-bay deck allocation · Drag freight units to balance axle load
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      21,950 / 24,000 kg (91%)
                    </span>
                  </div>

                  {/* Trailer Box + Tractor Cab */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-5">
                      {DEMO_BAYS.map((bay) => (
                        <div
                          key={bay.code}
                          className={cn(
                            'rounded-xl border p-2 text-left transition-colors',
                            bay.state === 'overload'
                              ? 'border-rose-400 bg-rose-50 dark:border-rose-700 dark:bg-rose-950/40'
                              : bay.state === 'empty'
                                ? 'border-dashed border-slate-300 bg-card/60 dark:border-slate-700'
                                : 'border-brand-200 bg-card dark:border-brand-800/80',
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold text-ink">
                              {bay.code}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-1.5 py-0.5 text-[9px] font-bold',
                                bay.state === 'overload'
                                  ? 'bg-rose-600 text-white'
                                  : bay.state === 'empty'
                                    ? 'bg-subtle text-muted'
                                    : 'bg-lime-200 text-lime-900 dark:bg-lime-900 dark:text-lime-200',
                              )}
                            >
                              {bay.fill}%
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1">
                            {bay.cold ? (
                              <Snowflake className="h-3 w-3 shrink-0 text-sky-500" />
                            ) : (
                              <Package className="h-3 w-3 shrink-0 text-brand-600" />
                            )}
                            <span className="truncate text-[10px] font-semibold text-ink">
                              {bay.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-muted">{bay.kg}</p>
                        </div>
                      ))}
                    </div>

                    {/* Stylized Tractor Cab Silhouette */}
                    <div className="hidden h-36 w-20 shrink-0 flex-col justify-between rounded-r-3xl rounded-l-lg border-2 border-slate-300 bg-gradient-to-b from-brand-700 to-brand-900 p-2.5 text-white sm:flex dark:border-slate-700">
                      <div className="h-10 w-full rounded-tr-2xl rounded-tl-md bg-sky-200/80" />
                      <div className="space-y-1 text-center">
                        <span className="block font-mono text-[9px] font-bold text-lime-300">
                          CAB
                        </span>
                        <div className="mx-auto h-5 w-5 rounded-full border-2 border-slate-200 bg-slate-900" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Shipment Status Cards */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: 'Loading', val: '14', tone: 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300' },
                    { label: 'In Transit', val: '42', tone: 'bg-brand-50 text-brand-800 dark:bg-brand-950/40 dark:text-brand-300' },
                    { label: 'Delivered', val: '38', tone: 'bg-lime-50 text-lime-800 dark:bg-lime-950/40 dark:text-lime-300' },
                    { label: 'Delayed', val: '3', tone: 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300' },
                  ].map((item) => (
                    <div key={item.label} className={cn('rounded-2xl p-3', item.tone)}>
                      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xl font-bold">{item.val}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 4 cols: Load Balance Panel + Mini Gantt */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-4">
                <div className="rounded-2xl border border-border bg-subtle/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-ink">Load Planning Balance</p>
                    <Scale className="h-4 w-4 text-brand-600" />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-medium">
                      <span className="text-muted">Total Payload</span>
                      <span className="font-bold text-ink">91% used</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className="h-full w-[91%] rounded-full bg-lime-500" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-muted">
                      <span>Rear Axle 52%</span>
                      <span>Front Axle 48%</span>
                    </div>
                    <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className="w-[52%] bg-brand-600" />
                      <div className="w-[48%] bg-lime-400" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>Bay A4 exceeds 3,000 kg cap — move 1 pallet to A5</span>
                  </div>
                </div>

                {/* Mini Gantt Chart */}
                <div className="rounded-2xl border border-border bg-subtle/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold text-ink">Dock &amp; Corridor Gantt</p>
                    <span className="text-[10px] font-medium text-muted">06:00 – 22:00</span>
                  </div>
                  <div className="space-y-2.5">
                    {GANTT_BARS.map((bar) => (
                      <div key={bar.truck} className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="font-mono font-bold text-ink">{bar.truck}</span>
                          <span className="text-muted">{bar.route}</span>
                        </div>
                        <div className="relative h-5 rounded-full bg-card border border-border/80">
                          <div
                            className={cn(
                              'absolute top-0.5 bottom-0.5 rounded-full opacity-90',
                              bar.tone,
                            )}
                            style={{ left: bar.left, width: bar.width }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
