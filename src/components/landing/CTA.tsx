import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';

export interface CTAProps {
  onOpenDemo: (plan?: string) => void;
}

export function CTA({ onOpenDemo }: CTAProps) {
  const { cta } = LANDING_CONTENT;

  return (
    <section id="cta" className="scroll-mt-24 py-12 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand-700 px-6 py-14 text-center text-white shadow-shell sm:px-12 sm:py-16">
          {/* Decorative soft highlights */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-lime-400/25 blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-lime-300 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-400" aria-hidden="true" />
              {cta.eyebrow}
            </span>

            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {cta.headline}
            </h2>
            <p className="mt-4 text-base text-brand-100">{cta.description}</p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onOpenDemo()}
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-7 py-3.5 text-sm font-semibold text-white shadow-lg transition-all hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-700"
              >
                {cta.primaryCta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <Link
                to={cta.secondaryHref}
                className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {cta.secondaryCta}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
