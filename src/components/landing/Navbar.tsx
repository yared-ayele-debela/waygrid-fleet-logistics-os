import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { LANDING_CONTENT } from '@/content/landing';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';

export interface NavbarProps {
  onOpenDemo: (plan?: string) => void;
}

export function Navbar({ onOpenDemo }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  const { brand, navbar } = LANDING_CONTENT;

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="#top"
          className="group inline-flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
        >
          <img
            src="/Waygrid.jpeg"
            alt="Waygrid logo"
            width={40}
            height={40}
            className="h-10 w-10 rounded-2xl object-cover shadow-pill transition-transform group-hover:scale-105"
          />
          <span className="leading-none">
            <span className="flex items-center gap-1.5">
              <span className="text-lg font-bold tracking-tight text-ink">{brand.name}</span>
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full bg-lime-400 ring-2 ring-lime-400/30"
              />
            </span>
            <span className="hidden text-[11px] font-medium text-muted sm:block">
              {brand.tagline}
            </span>
          </span>
        </a>

        {/* Desktop Pill Nav */}
        <nav
          aria-label="Primary landing navigation"
          className="hidden items-center gap-1 rounded-full border border-border bg-card px-2 py-1.5 shadow-card md:flex"
        >
          {navbar.links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/track"
            className="rounded-full px-4 py-1.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            Track Shipment
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted transition-colors hover:border-brand-300 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <Link
            to={isAuthenticated ? navbar.dashboardHref : navbar.loginHref}
            className="rounded-full px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {isAuthenticated ? navbar.dashboardLabel : navbar.loginLabel}
          </Link>

          <button
            type="button"
            onClick={() => onOpenDemo()}
            className="inline-flex items-center justify-center rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
          >
            {navbar.ctaLabel}
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-ink"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 pb-5 pt-3 shadow-shell md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navbar.links.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/track"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950/40"
            >
              Track Shipment
            </Link>
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <Link
              to={isAuthenticated ? navbar.dashboardHref : navbar.loginHref}
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center rounded-full border border-border bg-subtle px-4 py-2.5 text-sm font-semibold text-ink"
            >
              {isAuthenticated ? navbar.dashboardLabel : navbar.loginLabel}
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenDemo();
              }}
              className="inline-flex items-center justify-center rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white dark:bg-white dark:text-slate-950"
            >
              {navbar.ctaLabel}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
