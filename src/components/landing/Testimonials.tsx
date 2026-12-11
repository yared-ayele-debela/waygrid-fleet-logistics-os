import { motion } from 'framer-motion';
import { Quote } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';

export function Testimonials() {
  const { testimonials } = LANDING_CONTENT;

  return (
    <section id="testimonials" className="scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {testimonials.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {testimonials.heading}
          </h2>
          <p className="mt-2 text-xs font-medium text-muted">{testimonials.disclaimer}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {testimonials.items.map((item, idx) => (
            <motion.figure
              key={item.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className="flex flex-col justify-between rounded-3xl border border-border bg-card p-7 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Quote className="h-6 w-6 text-brand-300 dark:text-brand-700" aria-hidden="true" />
                  <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Sample quote
                  </span>
                </div>
                <blockquote className="mt-4 text-sm leading-relaxed text-ink">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>

              <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">
                  {item.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{item.name}</p>
                  <p className="truncate text-xs text-muted">
                    {item.role}, {item.company}
                  </p>
                  <p className="text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                    {item.fleetSize}
                  </p>
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
