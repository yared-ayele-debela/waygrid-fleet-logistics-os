import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Kanban,
  MapPin,
  Package,
  Radio,
  Snowflake,
} from 'lucide-react';
import { LANDING_CONTENT, type ProductTabItem } from '@/content/landing';
import { cn } from '@/lib/cn';

const TAB_ICONS: Record<ProductTabItem['id'], typeof Boxes> = {
  'load-planning': Boxes,
  dispatch: Kanban,
  'live-tracking': MapPin,
  reports: BarChart3,
};

function ShowcaseMockup({ tabId }: { tabId: ProductTabItem['id'] }) {
  switch (tabId) {
    case 'load-planning':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="text-xs font-bold text-ink">Trailer Bay Grid · NL-482-HL</p>
              <p className="text-[11px] text-muted">Drag pallets into upper or lower bays</p>
            </div>
            <span className="rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
              Balance OK · 51/49
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[
              { code: 'U1', kg: '1,620 kg', pct: 81, cold: true },
              { code: 'U2', kg: '1,480 kg', pct: 74, cold: false },
              { code: 'U3', kg: '1,810 kg', pct: 90, cold: false },
              { code: 'U4', kg: '0 kg', pct: 0, cold: false },
              { code: 'U5', kg: '1,210 kg', pct: 61, cold: true },
              { code: 'U6', kg: '1,540 kg', pct: 77, cold: false },
              { code: 'L1', kg: '2,410 kg', pct: 89, cold: false },
              { code: 'L2', kg: '2,280 kg', pct: 84, cold: false },
              { code: 'L3', kg: '2,590 kg', pct: 96, cold: true },
              { code: 'L4', kg: '2,120 kg', pct: 79, cold: false },
              { code: 'L5', kg: '1,890 kg', pct: 70, cold: false },
              { code: 'L6', kg: '2,040 kg', pct: 76, cold: false },
            ].map((bay) => (
              <div
                key={bay.code}
                className={cn(
                  'rounded-xl border p-2.5',
                  bay.pct === 0
                    ? 'border-dashed border-border bg-subtle/40'
                    : bay.pct >= 95
                      ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30'
                      : 'border-brand-200 bg-card dark:border-brand-900',
                )}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono font-bold text-ink">{bay.code}</span>
                  <span className="font-bold text-brand-700 dark:text-brand-300">{bay.pct}%</span>
                </div>
                <div className="mt-2 flex items-center gap-1 text-[10px] text-muted">
                  {bay.cold ? (
                    <Snowflake className="h-3 w-3 text-sky-500" />
                  ) : (
                    <Package className="h-3 w-3 text-brand-600" />
                  )}
                  <span className="truncate">{bay.kg}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl bg-subtle/70 p-3">
              <p className="text-[11px] font-medium text-muted">Payload utilization</p>
              <p className="mt-1 text-base font-bold text-ink">20,990 / 24,000 kg</p>
              <div className="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="h-full w-[87%] rounded-full bg-brand-600" />
              </div>
            </div>
            <div className="rounded-2xl bg-subtle/70 p-3">
              <p className="text-[11px] font-medium text-muted">Axle weight split</p>
              <p className="mt-1 text-base font-bold text-ink">51% Rear · 49% Front</p>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full">
                <div className="w-[51%] bg-brand-600" />
                <div className="w-[49%] bg-lime-400" />
              </div>
            </div>
          </div>
        </div>
      );

    case 'dispatch':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="text-xs font-bold text-ink">Dispatch Kanban Board</p>
              <p className="text-[11px] text-muted">Live conflict checks across drivers &amp; trucks</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <AlertTriangle className="h-3 w-3" />
              1 Conflict Guarded
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            {[
              {
                title: 'Unassigned',
                cards: [
                  { ref: 'USA-91420', lane: 'Chicago → Dallas', meta: '14,200 kg', alert: null },
                  { ref: 'EUR-22914', lane: 'Antwerp → Lyon', meta: '9,800 kg', alert: null },
                ],
              },
              {
                title: 'Assigned',
                cards: [
                  { ref: 'EUR-51088', lane: 'Rotterdam → Berlin', meta: 'NL-482-HL · L. Meyer', alert: null },
                  { ref: 'USA-44012', lane: 'Miami → Atlanta', meta: 'US-TX-19 · Blocked', alert: 'CDL expired' },
                ],
              },
              {
                title: 'En Route',
                cards: [
                  { ref: 'EUR-78310', lane: 'Hamburg → Madrid', meta: 'DE-719-HL · 82 km/h', alert: null },
                ],
              },
              {
                title: 'Completed',
                cards: [
                  { ref: 'USA-30911', lane: 'LA → Seattle', meta: 'e-POD signed 11:40', alert: null },
                ],
              },
            ].map((col) => (
              <div key={col.title} className="rounded-2xl bg-subtle/70 p-2.5 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold text-ink">{col.title}</span>
                  <span className="rounded-full bg-card px-1.5 py-0.5 text-[10px] font-bold text-muted">
                    {col.cards.length}
                  </span>
                </div>
                {col.cards.map((card) => (
                  <div
                    key={card.ref}
                    className={cn(
                      'rounded-xl border bg-card p-2.5 shadow-sm',
                      card.alert ? 'border-rose-400' : 'border-border',
                    )}
                  >
                    <p className="font-mono text-[11px] font-bold text-brand-700 dark:text-brand-300">
                      {card.ref}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-ink">{card.lane}</p>
                    <p className="mt-1 text-[10px] text-muted">{card.meta}</p>
                    {card.alert && (
                      <span className="mt-1.5 inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        {card.alert}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      );

    case 'live-tracking':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-lime-600" />
              <p className="text-xs font-bold text-ink">Live Fleet Telemetry · 30 Units Online</p>
            </div>
            <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              Geofences: ON
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="space-y-2 sm:col-span-5">
              {[
                { plate: 'NL-482-HL', lane: 'Rotterdam → Berlin', speed: '84 km/h', eta: 'ETA 15:40' },
                { plate: 'DE-719-HL', lane: 'Hamburg → Madrid', speed: '79 km/h', eta: 'ETA 19:15' },
                { plate: 'US-IL-209', lane: 'Chicago → Dallas', speed: '91 km/h', eta: 'ETA 17:05' },
              ].map((u, idx) => (
                <div
                  key={u.plate}
                  className={cn(
                    'rounded-xl border p-2.5',
                    idx === 0
                      ? 'border-brand-400 bg-brand-50/70 dark:bg-brand-950/40'
                      : 'border-border bg-subtle/40',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-ink">{u.plate}</span>
                    <span className="rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                      {u.speed}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    {u.lane} · {u.eta}
                  </p>
                </div>
              ))}
            </div>

            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-brand-50 via-card to-lime-50 p-4 sm:col-span-7 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/50">
              <svg viewBox="0 0 320 150" className="h-36 w-full" fill="none" aria-hidden="true">
                <circle cx="64" cy="96" r="30" fill="#7C3AED" fillOpacity="0.12" stroke="#7C3AED" strokeDasharray="4 4" />
                <circle cx="256" cy="52" r="26" fill="#84CC16" fillOpacity="0.18" stroke="#65A30D" strokeDasharray="4 4" />
                <path d="M64 96 C 120 40, 188 112, 256 52" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" />
                <path d="M64 96 C 102 58, 146 72, 182 80" stroke="#84CC16" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="182" cy="80" r="7" fill="#6D28D9" stroke="#FFFFFF" strokeWidth="2.5" />
                <circle cx="64" cy="96" r="5" fill="#0F172A" />
                <circle cx="256" cy="52" r="5" fill="#65A30D" />
              </svg>

              <div className="mt-2 flex items-center gap-3 rounded-xl border border-border bg-card/90 px-3 py-2 text-[11px]">
                <span className="font-semibold text-ink">Playback</span>
                <div className="h-1.5 flex-1 rounded-full bg-subtle overflow-hidden">
                  <div className="h-full w-2/3 rounded-full bg-brand-600" />
                </div>
                <span className="font-mono text-[10px] text-muted">12:45</span>
              </div>
            </div>
          </div>
        </div>
      );

    case 'reports':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="text-xs font-bold text-ink">Executive Margin &amp; SLA Analytics</p>
              <p className="text-[11px] text-muted">Last 30 days · EU &amp; US Corridors</p>
            </div>
            <div className="flex gap-1.5">
              <span className="rounded-full border border-border bg-subtle px-2.5 py-1 text-[10px] font-semibold text-ink">
                CSV
              </span>
              <span className="rounded-full bg-brand-700 px-2.5 py-1 text-[10px] font-semibold text-white">
                PDF
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: 'Utilization', value: '88.4%', delta: '+4.2%' },
              { label: 'On-Time SLA', value: '97.2%', delta: '+1.8%' },
              { label: 'Gross Margin', value: '31.6%', delta: '+2.4%' },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-border bg-subtle/60 p-3">
                <p className="text-[10px] font-medium text-muted">{kpi.label}</p>
                <p className="mt-1 text-lg font-bold text-ink">{kpi.value}</p>
                <span className="mt-1 inline-block rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                  {kpi.delta}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-subtle/50 p-3.5">
            <p className="mb-2 text-[11px] font-semibold text-ink">Weekly Shipments &amp; Cost Split</p>
            <div className="flex items-end gap-2.5 h-24">
              {[62, 74, 69, 86, 92, 78, 84].map((val, idx) => (
                <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex w-full items-end gap-0.5 h-20">
                    <div
                      className="flex-1 rounded-t-md bg-brand-600"
                      style={{ height: `${val}%` }}
                    />
                    <div
                      className="flex-1 rounded-t-md bg-lime-400"
                      style={{ height: `${Math.max(25, val - 22)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-muted">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'][idx]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
  }
}

export function ProductTabs() {
  const { productTabs } = LANDING_CONTENT;
  const [activeId, setActiveId] = useState<ProductTabItem['id']>(productTabs.tabs[0].id);

  const activeTab = productTabs.tabs.find((t) => t.id === activeId) ?? productTabs.tabs[0];

  return (
    <section id="showcase" className="scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {productTabs.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {productTabs.heading}
          </h2>
          <p className="mt-3 text-base text-muted">{productTabs.subheading}</p>
        </div>

        {/* Pill Tab Switcher */}
        <div className="mt-9 flex justify-center">
          <div
            role="tablist"
            aria-label="Product showcase views"
            className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-border bg-card p-1.5 shadow-card"
          >
            {productTabs.tabs.map((tab) => {
              const Icon = TAB_ICONS[tab.id];
              const isSelected = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveId(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:text-sm',
                    isSelected
                      ? 'bg-brand-700 text-white shadow-pill'
                      : 'text-muted hover:bg-subtle hover:text-ink',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Panel */}
        <div
          id={`panel-${activeTab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab.id}`}
          className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-shell sm:p-8"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
            >
              <div className="space-y-5 lg:col-span-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                  <span>{activeTab.metricLabel}:</span>
                  <strong className="text-ink dark:text-white">{activeTab.metricValue}</strong>
                </div>

                <h3 className="text-2xl font-bold tracking-tight text-ink">
                  {activeTab.headline}
                </h3>
                <p className="text-sm leading-relaxed text-muted">{activeTab.description}</p>

                <ul className="space-y-3 pt-1">
                  {activeTab.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-sm text-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-lime-600 dark:text-lime-400"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-border bg-subtle/40 p-4 sm:p-5 lg:col-span-7">
                <ShowcaseMockup tabId={activeTab.id} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
