import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';

export function HowItWorks() {
  const { howItWorks } = LANDING_CONTENT;

  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 border-y border-border/70 bg-card/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {howItWorks.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {howItWorks.heading}
          </h2>
          <p className="mt-3 text-base text-muted">{howItWorks.subheading}</p>
        </div>

        <div className="relative mt-14">
          {/* Desktop horizontal connecting line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-12 hidden h-0.5 bg-gradient-to-r from-brand-200 via-brand-500 to-lime-400 lg:block dark:from-brand-900 dark:via-brand-600 dark:to-lime-700"
          />

          <ol className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {howItWorks.steps.map((step, idx) => (
              <motion.li
                key={step.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                className="relative rounded-3xl border border-border bg-card p-7 shadow-card"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 font-mono text-base font-bold text-white shadow-pill">
                    {step.step}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-100 px-3 py-1 text-[11px] font-semibold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {step.highlight}
                  </span>
                </div>

                <h3 className="mt-6 text-lg font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.description}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
