import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  FileText,
  MapPin,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Truck,
} from 'lucide-react';
import { useUIStore } from '@/stores/useUIStore';

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/track\/([A-Za-z0-9_-]+)/i);
  if (match?.[1]) {
    return match[1];
  }
  return trimmed.replace(/^\/+|\/+$/g, '');
}

export function PublicTrackLookupPage() {
  const navigate = useNavigate();
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const token = extractToken(input);
    if (!token || token.length < 6) {
      setError('Please enter a valid tracking token or paste your full /track/... link.');
      return;
    }
    setError(null);
    navigate(`/track/${encodeURIComponent(token)}`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-pill">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-ink">Waygrid Logistics</p>
              <p className="text-[11px] text-muted">Public Shipment Tracking</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/" className="haulora-btn-secondary px-3 py-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="haulora-card p-6 sm:p-10 space-y-6">
          <div className="space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              No Login Required
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Track Your Shipment Live
            </h1>
            <p className="mx-auto max-w-lg text-sm text-muted">
              Enter the tracking token or paste the shareable tracking URL sent by your dispatcher to view live truck GPS location, ETA, stop progress, and downloadable BOL/POD documents.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Paste tracking token or full /track/{token} link..."
                  aria-label="Tracking token or URL"
                  className="haulora-input pl-10 py-3 text-sm"
                />
              </div>
              <button type="submit" className="haulora-btn-primary px-6 py-3 text-sm shrink-0">
                Track Shipment
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}
          </form>

          <div className="grid grid-cols-1 gap-3 pt-4 border-t border-border sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-subtle/40 p-3.5 space-y-1">
              <MapPin className="h-4 w-4 text-brand-600" />
              <p className="text-xs font-bold text-ink">Live Truck GPS &amp; ETA</p>
              <p className="text-[11px] text-muted">
                Auto-refreshing map position, speed, remaining distance, and stop progress.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-subtle/40 p-3.5 space-y-1">
              <FileText className="h-4 w-4 text-lime-600" />
              <p className="text-xs font-bold text-ink">Instant BOL &amp; POD PDFs</p>
              <p className="text-[11px] text-muted">
                Download official Bill of Lading and signed e-POD with signature &amp; dock photo.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-subtle/40 p-3.5 space-y-1">
              <Bell className="h-4 w-4 text-brand-600" />
              <p className="text-xs font-bold text-ink">Automated Alerts</p>
              <p className="text-[11px] text-muted">
                Self-subscribe for email or SMS notifications on pickup, delay, and delivery.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
