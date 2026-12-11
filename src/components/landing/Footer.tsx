import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Github, Linkedin, Mail, Twitter } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';
import { submitLead } from '@/api/leads';

const newsletterSchema = z.object({
  email: z.string().email('Please enter a valid work email'),
});

type NewsletterValues = z.infer<typeof newsletterSchema>;

export function Footer() {
  const { brand, footer } = LANDING_CONTENT;
  const [subscribed, setSubscribed] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
  });

  const onSubscribe = async (values: NewsletterValues) => {
    await submitLead({
      type: 'newsletter',
      name: 'Newsletter Subscriber',
      email: values.email,
    });
    setSubscribed(true);
    reset();
  };

  return (
    <footer className="border-t border-border bg-card pt-16 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand + Newsletter */}
          <div className="space-y-5 lg:col-span-4">
            <a href="#top" className="inline-flex items-center gap-2.5">
              <img
                src="/Waygrid.jpeg"
                alt="Waygrid logo"
                width={40}
                height={40}
                loading="lazy"
                className="h-10 w-10 rounded-2xl object-cover shadow-pill"
              />
              <span className="text-lg font-bold tracking-tight text-ink">{brand.name}</span>
            </a>

            <p className="max-w-sm text-sm leading-relaxed text-muted">{brand.description}</p>

            {/* Newsletter Signup */}
            <div className="rounded-2xl border border-border bg-subtle/60 p-4">
              <p className="text-xs font-bold text-ink">{footer.newsletterTitle}</p>
              <p className="mt-1 text-xs text-muted">{footer.newsletterSubtitle}</p>

              {subscribed ? (
                <p
                  role="status"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-lime-700 dark:text-lime-400"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Subscribed! Check your inbox next month.
                </p>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubscribe)}
                  noValidate
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <div className="flex-1">
                    <label htmlFor="footer-newsletter-email" className="sr-only">
                      Work email for newsletter
                    </label>
                    <input
                      id="footer-newsletter-email"
                      type="email"
                      placeholder={footer.newsletterPlaceholder}
                      {...register('email')}
                      className="haulora-input rounded-full py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-950"
                  >
                    {isSubmitting ? 'Saving...' : footer.newsletterCta}
                  </button>
                </form>
              )}
              {errors.email && (
                <p role="alert" className="mt-1.5 text-xs text-rose-600">
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>

          {/* 4 Link Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            {footer.columns.map((col) => (
              <div key={col.title}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => {
                    const isInternalRoute = link.href.startsWith('/');
                    const isExternal = link.href.startsWith('http');
                    return (
                      <li key={link.label}>
                        {isInternalRoute ? (
                          <Link
                            to={link.href}
                            className="text-sm text-muted transition-colors hover:text-brand-700 dark:hover:text-brand-400"
                          >
                            {link.label}
                          </Link>
                        ) : (
                          <a
                            href={link.href}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noreferrer' : undefined}
                            className="text-sm text-muted transition-colors hover:text-brand-700 dark:hover:text-brand-400"
                          >
                            {link.label}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Copyright & Socials */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted">{brand.copyright}</p>

          <div className="flex items-center gap-2">
            {[
              { label: 'Waygrid on LinkedIn', icon: Linkedin, href: '#top' },
              { label: 'Waygrid on X / Twitter', icon: Twitter, href: '#top' },
              { label: 'Waygrid on GitHub', icon: Github, href: '#top' },
              { label: 'Email Waygrid sales', icon: Mail, href: 'mailto:sales@waygrid.io' },
            ].map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.label}
                  href={social.href}
                  aria-label={social.label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-subtle text-muted transition-colors hover:border-brand-300 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
