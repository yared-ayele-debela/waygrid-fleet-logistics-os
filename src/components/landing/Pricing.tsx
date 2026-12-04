import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';
import { cn } from '@/lib/cn';

export interface PricingProps {
  onOpenDemo: (plan?: string) => void;
}

export function Pricing({ onOpenDemo }: PricingProps) {
  const { pricing } = LANDING_CONTENT;
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly');

  return (
    <section
      id="pricing"
      className="scroll-mt-24 border-y border-border/70 bg-card/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {pricing.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {pricing.heading}
          </h2>
          <p className="mt-3 text-base text-muted">{pricing.subheading}</p>

          {/* Monthly / Yearly Toggle */}
          <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-card">
            <button
              type="button"
              aria-pressed={billing === 'monthly'}
              onClick={() => setBilling('monthly')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600',
                billing === 'monthly'
                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                  : 'text-muted hover:text-ink',
              )}
            >
              {pricing.monthlyLabel}
            </button>
            <button
              type="button"
              aria-pressed={billing === 'yearly'}
              onClick={() => setBilling('yearly')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600',
                billing === 'yearly'
                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                  : 'text-muted hover:text-ink',
              )}
            >
              {pricing.yearlyLabel}
              <span className="rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                {pricing.yearlySavingsBadge}
              </span>
            </button>
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-muted">{pricing.disclaimer}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {pricing.plans.map((plan, idx) => {
            const price =
              billing === 'yearly' ? plan.yearlyPricePerTruck : plan.monthlyPricePerTruck;

            return (
              <motion.article
                key={plan.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className={cn(
                  'relative flex flex-col justify-between rounded-3xl border p-7 transition-shadow',
                  plan.highlighted
                    ? 'border-brand-600 bg-card shadow-shell ring-2 ring-brand-600/20'
                    : 'border-border bg-card shadow-card',
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-ink">{plan.name}</h3>
                    {plan.badge && (
                      <span className="rounded-full bg-brand-700 px-3 py-1 text-[11px] font-bold text-white">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-muted">{plan.description}</p>

                  <div className="mt-6 flex items-baseline gap-1">
                    {price !== null ? (
                      <>
                        <span className="text-4xl font-bold tracking-tight text-ink">
                          ${price}
                        </span>
                        <span className="text-xs font-medium text-muted">
                          / truck / mo {billing === 'yearly' ? '(billed annually)' : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-4xl font-bold tracking-tight text-ink">Custom</span>
                    )}
                  </div>

                  <ul className="mt-6 space-y-3 border-t border-border pt-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-ink">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-300">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDemo(plan.name)}
                  className={cn(
                    'mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2',
                    plan.highlighted
                      ? 'bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200'
                      : 'border border-border bg-subtle text-ink hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/40',
                  )}
                >
                  {plan.ctaLabel}
                </button>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
