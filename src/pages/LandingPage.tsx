import { lazy, Suspense, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navbar } from '@/components/landing/Navbar';
import { Hero } from '@/components/landing/Hero';
import { LogoStrip } from '@/components/landing/LogoStrip';
import { Stats } from '@/components/landing/Stats';
import { DemoModal } from '@/components/landing/DemoModal';

// Lazy-load below-the-fold sections for optimal initial Lighthouse performance
const FeatureGrid = lazy(() =>
  import('@/components/landing/FeatureGrid').then((m) => ({ default: m.FeatureGrid })),
);
const HowItWorks = lazy(() =>
  import('@/components/landing/HowItWorks').then((m) => ({ default: m.HowItWorks })),
);
const ProductTabs = lazy(() =>
  import('@/components/landing/ProductTabs').then((m) => ({ default: m.ProductTabs })),
);
const Roles = lazy(() =>
  import('@/components/landing/Roles').then((m) => ({ default: m.Roles })),
);
const Testimonials = lazy(() =>
  import('@/components/landing/Testimonials').then((m) => ({ default: m.Testimonials })),
);
const Pricing = lazy(() =>
  import('@/components/landing/Pricing').then((m) => ({ default: m.Pricing })),
);
const FAQ = lazy(() =>
  import('@/components/landing/FAQ').then((m) => ({ default: m.FAQ })),
);
const CTA = lazy(() =>
  import('@/components/landing/CTA').then((m) => ({ default: m.CTA })),
);
const Footer = lazy(() =>
  import('@/components/landing/Footer').then((m) => ({ default: m.Footer })),
);

function SectionFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" aria-hidden="true">
      <div className="h-56 animate-pulse rounded-3xl bg-card/70 border border-border" />
    </div>
  );
}

export function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string | undefined>(undefined);

  useEffect(() => {
    const prevBehavior = document.documentElement.style.scrollBehavior;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      document.documentElement.style.scrollBehavior = 'smooth';
    }
    return () => {
      document.documentElement.style.scrollBehavior = prevBehavior;
    };
  }, []);

  const handleOpenDemo = (plan?: string) => {
    setSelectedPlan(plan);
    setDemoOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-slate-950 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <Navbar onOpenDemo={handleOpenDemo} />

        <main id="main-content">
          <Hero onOpenDemo={handleOpenDemo} />
          <LogoStrip />
          <Stats />

          <Suspense fallback={<SectionFallback />}>
            <FeatureGrid />
            <HowItWorks />
            <ProductTabs />
            <Roles />
            <Testimonials />
            <Pricing onOpenDemo={handleOpenDemo} />
            <FAQ />
            <CTA onOpenDemo={handleOpenDemo} />
          </Suspense>
        </main>

        <Suspense fallback={null}>
          <Footer />
        </Suspense>

        <DemoModal
          open={demoOpen}
          selectedPlan={selectedPlan}
          onClose={() => setDemoOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
