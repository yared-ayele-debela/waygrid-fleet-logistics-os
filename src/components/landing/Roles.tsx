import { motion } from 'framer-motion';
import { CheckCircle2, ClipboardList, ShieldCheck, Truck } from 'lucide-react';
import { LANDING_CONTENT, type RoleBenefitItem } from '@/content/landing';

const ROLE_ICONS: Record<RoleBenefitItem['id'], typeof ClipboardList> = {
  dispatchers: ClipboardList,
  'fleet-managers': ShieldCheck,
  drivers: Truck,
};

export function Roles() {
  const { roles } = LANDING_CONTENT;

  return (
    <section
      id="roles"
      className="scroll-mt-24 border-y border-border/70 bg-card/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">
            {roles.eyebrow}
          </span>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {roles.heading}
          </h2>
          <p className="mt-3 text-base text-muted">{roles.subheading}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {roles.items.map((item, idx) => {
            const Icon = ROLE_ICONS[item.id];
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: idx * 0.07 }}
                className="flex flex-col rounded-3xl border border-border bg-card p-7 shadow-card"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold text-ink">{item.role}</h3>
                <p className="mt-1.5 text-sm font-medium text-brand-700 dark:text-brand-400">
                  {item.tagline}
                </p>

                <ul className="mt-6 space-y-3 border-t border-border pt-5">
                  {item.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-sm text-muted">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-lime-600 dark:text-lime-400"
                        aria-hidden="true"
                      />
                      <span className="text-ink">{bullet}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
