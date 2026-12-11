import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { LANDING_CONTENT, type StatItem } from '@/content/landing';

function AnimatedCounter({ item }: { item: StatItem }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? item.value : 0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReduced) {
      setDisplay(item.value);
      return;
    }

    const durationMs = 900;
    const start = performance.now();
    let frame = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(eased * item.value));
      if (progress < 1) {
        frame = window.requestAnimationFrame(step);
      }
    };

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [inView, item.value, prefersReduced]);

  return (
    <div
      ref={ref}
      className="rounded-3xl border border-border bg-card p-6 shadow-card transition-shadow hover:shadow-card-hover"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">
          {item.prefix ?? ''}
          {display}
          <span className="text-brand-700 dark:text-brand-400">{item.suffix}</span>
        </p>
        <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
          Sample
        </span>
      </div>
      <p className="mt-3 text-sm font-bold text-ink">{item.label}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">{item.detail}</p>
    </div>
  );
}

export function Stats() {
  const { stats } = LANDING_CONTENT;

  return (
    <section aria-label="Operational impact metrics" className="py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full bg-lime-100 px-3 py-1 text-xs font-semibold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-500" aria-hidden="true" />
            {stats.badge}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.items.map((item) => (
            <AnimatedCounter key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
