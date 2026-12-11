import { LANDING_CONTENT } from '@/content/landing';

export function LogoStrip() {
  const { logoStrip } = LANDING_CONTENT;

  return (
    <section
      aria-label="Trusted logistics partners"
      className="border-y border-border/70 bg-card/70 py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-center gap-1 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            {logoStrip.heading}
          </p>
          <p className="text-[11px] text-muted/80">{logoStrip.disclaimer}</p>
        </div>

        <ul className="mt-7 grid grid-cols-2 items-center justify-items-center gap-6 sm:grid-cols-3 lg:grid-cols-6">
          {logoStrip.logos.map((logo, idx) => (
            <li
              key={logo.id}
              className="flex items-center gap-2 text-slate-400 grayscale transition-colors hover:text-ink dark:text-slate-500 dark:hover:text-slate-200"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                {idx % 3 === 0 ? (
                  <>
                    <rect x="3" y="4" width="18" height="16" rx="4" stroke="currentColor" strokeWidth="2" />
                    <path d="M7 12h10M12 7v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </>
                ) : idx % 3 === 1 ? (
                  <>
                    <path
                      d="M4 17L12 5l8 12H4z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <circle cx="12" cy="13" r="2" fill="currentColor" />
                  </>
                ) : (
                  <>
                    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" />
                    <path d="M8 12h8M12 8l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </>
                )}
              </svg>
              <span className="text-sm font-bold tracking-tight">{logo.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
