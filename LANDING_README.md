# Waygrid Marketing Landing Page

High-converting marketing landing page for **Waygrid**, mounted at `/` separately from the authenticated application dashboard at `/app`, featuring the `public/Waygrid.jpeg` brand logo and reusing Waygrid's exact design tokens (`#F4F5F7` light gray canvas, `rounded-3xl` white cards, `#6D28D9` / `#7C3AED` purple accent, `#84CC16` / `#A3E635` lime success badges, near-black pill primary buttons, and Inter typography).

## Routes

| Path | Description |
| --- | --- |
| `/` | Public marketing landing page (`src/pages/LandingPage.tsx`) |
| `/login` | Sanctum login page (redirects to `/app` on sign-in) |
| `/app` | Authenticated Waygrid Dashboard & fleet operations workspace |

## Architecture & Files

- **Single Content Source**: [`src/content/landing.ts`](src/content/landing.ts) stores all marketing copy, navigation links, sample metrics, placeholder carrier logos, placeholder pricing tiers, sample testimonials, and FAQ answers.
- **Modular Components** (`src/components/landing/`):
  - `Navbar.tsx` — Sticky pill navbar with smooth-scroll links, theme toggle, Log in, Book a demo button, and mobile drawer
  - `Hero.tsx` — Headline, dual CTAs, trust line, and static React Trucks Management mockup (bay grid + balance meter + Gantt + floating metric cards) over an ambient purple glow
  - `LogoStrip.tsx` — Grayscale SVG placeholder carrier logos
  - `Stats.tsx` — 4 scroll-triggered animated counters respecting `prefers-reduced-motion`
  - `FeatureGrid.tsx` — 6-card bento grid with custom React mini UI visuals
  - `HowItWorks.tsx` — 3 numbered rollout steps with connecting gradient bar
  - `ProductTabs.tsx` — Interactive 4-tab product showcase (Load Planning, Dispatch, Live Tracking, Reports)
  - `Roles.tsx` — Benefit cards for Dispatchers, Fleet managers, and Drivers
  - `Testimonials.tsx` — 3 sample customer quote cards
  - `Pricing.tsx` — Starter, Growth (highlighted), and Enterprise plans with monthly/yearly toggle
  - `FAQ.tsx` — Accessible 6-question accordion
  - `CTA.tsx` — Final purple rounded-3xl call-to-action card
  - `Footer.tsx` — 4 link columns, Zod-validated newsletter signup, social icon links, copyright
  - `DemoModal.tsx` — `react-hook-form` + `zod` demo booking modal posting to `POST /api/v1/leads`
- **Leads API**:
  - Frontend service: [`src/api/leads.ts`](src/api/leads.ts) — sends to `POST /api/v1/leads` with graceful mock fallback if `VITE_USE_MOCKS=true` or the backend is offline.
  - Laravel backend: `POST /api/v1/leads` (`LeadController`, `StoreLeadRequest`, `Lead` model, `leads` table migration).

## Running Locally

```bash
# 1. Apply the new leads table migration in Laravel
cd backend && php artisan migrate

# 2. Start Laravel API (optional — form falls back gracefully when offline)
composer run dev

# 3. Start Vite dev server (from project root)
pnpm dev
```

Visit `http://localhost:5173/` for the landing page and `http://localhost:5173/app` (or click **Log in**) for the operations dashboard.
