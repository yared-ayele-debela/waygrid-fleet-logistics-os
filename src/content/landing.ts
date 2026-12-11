/**
 * Waygrid Marketing Landing Page Content
 * -----------------------------------------------------------------------------
 * All landing page copy, placeholder logos, sample metrics, pricing tiers,
 * testimonials, and FAQ entries live in this single file so marketing and
 * product teams can update text without touching React components.
 *
 * NOTE: Entries marked `[PLACEHOLDER]` or `[SAMPLE]` are illustrative values
 * intended to be replaced with your live customer data before launch.
 */

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface StatItem {
  id: string;
  value: number;
  prefix?: string;
  suffix: string;
  label: string;
  detail: string;
  isSample: true;
}

export interface FeatureItem {
  id:
    | 'load-planning'
    | 'dispatch'
    | 'tracking'
    | 'fleet-drivers'
    | 'maintenance'
    | 'fuel-analytics';
  title: string;
  description: string;
  badge: string;
  span?: 'wide' | 'normal';
}

export interface HowItWorksStep {
  step: string;
  title: string;
  description: string;
  highlight: string;
}

export interface ProductTabItem {
  id: 'load-planning' | 'dispatch' | 'live-tracking' | 'reports';
  label: string;
  headline: string;
  description: string;
  bullets: string[];
  metricLabel: string;
  metricValue: string;
}

export interface RoleBenefitItem {
  id: 'dispatchers' | 'fleet-managers' | 'drivers';
  role: string;
  tagline: string;
  bullets: string[];
}

export interface TestimonialItem {
  id: string;
  quote: string;
  name: string;
  role: string;
  company: string;
  fleetSize: string;
  initials: string;
  isSample: true;
}

export interface PricingPlan {
  id: 'starter' | 'growth' | 'enterprise';
  name: string;
  description: string;
  monthlyPricePerTruck: number | null; // null => Custom pricing [PLACEHOLDER]
  yearlyPricePerTruck: number | null;
  highlighted?: boolean;
  badge?: string;
  ctaLabel: string;
  features: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FooterColumn {
  title: string;
  links: Array<{ label: string; href: string }>;
}

export const LANDING_CONTENT = {
  brand: {
    name: 'Waygrid',
    tagline: 'Fleet & Logistics OS',
    description:
      'Visual trailer load planning, drag-and-drop dispatch, live GPS tracking, preventive maintenance, and fuel analytics built for modern road-freight teams.',
    copyright: `© ${new Date().getFullYear()} Waygrid Logistics Technologies. All rights reserved.`,
  },

  navbar: {
    links: [
      { label: 'Features', href: '#features' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'Pricing', href: '#pricing' },
      { label: 'FAQ', href: '#faq' },
    ] as NavLinkItem[],
    loginLabel: 'Log in',
    loginHref: '/login',
    dashboardLabel: 'Open app',
    dashboardHref: '/app',
    ctaLabel: 'Book a demo',
  },

  hero: {
    eyebrow: 'Fleet & Logistics Operations Platform',
    headline: 'Plan loads, dispatch drivers and track every truck in one place',
    subheadline:
      'Replace disconnected spreadsheets with visual trailer bay loading, conflict-free dispatch boards, and real-time GPS visibility across every corridor.',
    primaryCta: 'Book a demo',
    secondaryCta: 'See how it works',
    secondaryHref: '#how-it-works',
    trustLine: 'No credit card · Setup in a day · EU & US corridors',
    floatingCards: [
      {
        id: 'active',
        label: 'Active fleet',
        value: 'Active 91%',
        tone: 'lime' as const,
      },
      {
        id: 'weight',
        label: 'Payload gain',
        value: '+33% weight',
        tone: 'brand' as const,
      },
      {
        id: 'alert',
        label: 'Axle check',
        value: 'Alert: overload',
        tone: 'amber' as const,
      },
    ],
  },

  // [PLACEHOLDER] Replace with verified customer brand logos
  logoStrip: {
    heading: 'Trusted by logistics teams',
    disclaimer: 'Sample carrier partners',
    logos: [
      { id: 'nordfreight', name: 'NordFreight', region: 'EU' },
      { id: 'kestrel', name: 'Kestrel Haulage', region: 'US' },
      { id: 'vanguard', name: 'Vanguard ColdChain', region: 'EU' },
      { id: 'meridian', name: 'Meridian Cargo', region: 'US' },
      { id: 'rhineport', name: 'RhinePort Express', region: 'EU' },
      { id: 'atlasline', name: 'AtlasLine Freight', region: 'US' },
    ],
  },

  // [SAMPLE] Replace with audited customer benchmarks
  stats: {
    badge: 'Sample operational benchmarks',
    items: [
      {
        id: 'empty-runs',
        value: 30,
        suffix: '%',
        label: 'Fewer empty runs',
        detail: 'Higher trailer bay utilization across return legs',
        isSample: true,
      },
      {
        id: 'on-time',
        value: 98,
        suffix: '%',
        label: 'On-time delivery',
        detail: 'Proactive delay alerts before dock windows slip',
        isSample: true,
      },
      {
        id: 'load-planning',
        value: 2,
        suffix: 'x',
        label: 'Faster load planning',
        detail: 'Drag pallets into trailer bays with live balance meters',
        isSample: true,
      },
      {
        id: 'live-tracking',
        value: 24,
        suffix: '/7',
        label: 'Live GPS tracking',
        detail: 'Corridor telemetry, geofence triggers, and route playback',
        isSample: true,
      },
    ] as StatItem[],
  },

  features: {
    eyebrow: 'Platform capabilities',
    heading: 'Every operational workflow in one unified command center',
    subheading:
      'Built around how dispatchers, dock leads, and fleet managers actually run trucks every day.',
    items: [
      {
        id: 'load-planning',
        title: 'Visual load planning with truck bay grid',
        description:
          'Drag freight units onto upper and lower trailer bays with instant rear/front axle balance and overload warnings.',
        badge: 'Bay Grid',
        span: 'wide',
      },
      {
        id: 'dispatch',
        title: 'Dispatch board with drag and drop',
        description:
          'Move loads from Unassigned to Completed while automatically blocking expired licenses, HOS overruns, and double-bookings.',
        badge: 'Kanban',
        span: 'normal',
      },
      {
        id: 'tracking',
        title: 'Live GPS tracking and geofences',
        description:
          'Monitor every truck speed, route polyline, live ETA, and hub geofence with historical route playback.',
        badge: 'Telemetry',
        span: 'normal',
      },
      {
        id: 'fleet-drivers',
        title: 'Fleet and driver management',
        description:
          'Track vehicle capacity, odometer readings, CDL classes, safety scores, and weekly hours-of-service compliance.',
        badge: 'Directory',
        span: 'wide',
      },
      {
        id: 'maintenance',
        title: 'Maintenance and document expiry alerts',
        description:
          'Automate 30-day insurance, inspection, and CDL expiry warnings alongside workshop work orders and service calendars.',
        badge: 'Compliance',
        span: 'normal',
      },
      {
        id: 'fuel-analytics',
        title: 'Fuel and cost analytics',
        description:
          'Flag abnormal L/100km fuel burns immediately, track cost per kilometer, and export executive CSV or PDF reports.',
        badge: 'Cost Control',
        span: 'normal',
      },
    ] as FeatureItem[],
  },

  howItWorks: {
    eyebrow: 'Fast onboarding',
    heading: 'From spreadsheet chaos to live operations in three steps',
    subheading:
      'Import your vehicles, configure trailer bays, and start dispatching without weeks of IT work.',
    steps: [
      {
        step: '01',
        title: 'Add your fleet and drivers',
        description:
          'Import trucks, trailer bay layouts, depots, driver licenses, and existing GPS feeds via CSV or API in under an hour.',
        highlight: 'CSV import & GPS API ready',
      },
      {
        step: '02',
        title: 'Plan loads and dispatch',
        description:
          'Slot freight units onto visual truck bays, verify weight balance, assign conflict-free drivers, and send trip sheets instantly.',
        highlight: 'Automated conflict checks',
      },
      {
        step: '03',
        title: 'Track and optimize',
        description:
          'Follow live corridor progress, capture digital proof of delivery, prevent breakdown downtime, and cut fuel waste.',
        highlight: 'Real-time KPIs & exports',
      },
    ] as HowItWorksStep[],
  },

  productTabs: {
    eyebrow: 'Inside Waygrid',
    heading: 'Explore the exact workspace your operations team runs every day',
    subheading:
      'Switch tabs to preview how Waygrid unifies dock loading, dispatch, live tracking, and executive reporting.',
    tabs: [
      {
        id: 'load-planning',
        label: 'Load Planning',
        headline: 'Balance every trailer bay before the truck leaves the dock',
        description:
          'Inspect per-bay capacity percentages, axle distribution, and cold-chain tags on a visual side-view trailer grid.',
        bullets: [
          'Instant overload warnings per bay and total payload',
          'Rear-to-front axle weight split updated as units drop',
          'Duplicate proven load plans across matching trailers in one click',
        ],
        metricLabel: 'Average bay fill',
        metricValue: '91.4%',
      },
      {
        id: 'dispatch',
        label: 'Dispatch',
        headline: 'Zero double-booked trucks or expired-license assignments',
        description:
          'Drag shipments across Unassigned, Assigned, En Route, and Completed with server-side compliance guardrails.',
        bullets: [
          'Automatic checks for CDL expiry and 60h weekly HOS caps',
          'One-click "Resend to driver" trip notifications',
          'Overlap detection across multi-day regional corridors',
        ],
        metricLabel: 'Conflict catches',
        metricValue: '100% enforced',
      },
      {
        id: 'live-tracking',
        label: 'Live Tracking',
        headline: 'See every truck, ETA, and hub geofence on a single map',
        description:
          'Stream live vehicle coordinates from existing ELD hardware and scrub historical GPS breadcrumbs on demand.',
        bullets: [
          'Live speed, heading, and dynamic corridor ETA calculation',
          'Depot and customer geofence radius monitoring',
          'Timeline slider to replay past routes point by point',
        ],
        metricLabel: 'Telemetry cadence',
        metricValue: '10s live sync',
      },
      {
        id: 'reports',
        label: 'Reports',
        headline: 'Turn daily fleet activity into clear margin and SLA insights',
        description:
          'Compare utilization, on-time delivery, fuel anomalies, and driver scorecards by EU or US corridor and date range.',
        bullets: [
          'Operating cost breakdown across fuel, maintenance, labor, and tolls',
          'Driver safety and on-time performance leaderboards',
          'One-click CSV and queued PDF exports for leadership',
        ],
        metricLabel: 'Gross margin visibility',
        metricValue: 'Live P&L view',
      },
    ] as ProductTabItem[],
  },

  roles: {
    eyebrow: 'Built for every role',
    heading: 'One shared source of truth for dispatch, fleet, and road teams',
    subheading:
      'Role-based permissions show each team member only the views and controls they need.',
    items: [
      {
        id: 'dispatchers',
        role: 'Dispatchers',
        tagline: 'Assign faster with zero scheduling collisions',
        bullets: [
          'Drag-and-drop Kanban board with live truck and driver availability',
          'Visual bay planner and Gantt dock timeline on a single screen',
          'Automatic alerts when border holds or traffic threaten ETAs',
        ],
      },
      {
        id: 'fleet-managers',
        role: 'Fleet managers',
        tagline: 'Protect uptime, compliance, and cost per kilometer',
        bullets: [
          'Automated 30-day alerts for expiring insurance, inspections, and CDLs',
          'Preventive maintenance calendars paired with workshop work orders',
          'Fuel anomaly detection flagging abnormal L/100km burns immediately',
        ],
      },
      {
        id: 'drivers',
        role: 'Drivers',
        tagline: 'Clear trip instructions and faster dock handoffs',
        bullets: [
          'Instant assignment updates with exact bay loading sequences',
          'Transparent weekly hours-of-service tracking to prevent overruns',
          'Fast digital proof-of-delivery capture without paper chase',
        ],
      },
    ] as RoleBenefitItem[],
  },

  // [SAMPLE] Placeholder testimonials — replace with real customer quotes
  testimonials: {
    eyebrow: 'Customer stories',
    heading: 'How operations leaders run tighter corridors with Waygrid',
    disclaimer: 'Sample testimonials — replace with verified customer quotes',
    items: [
      {
        id: 't1',
        quote:
          'Visual bay planning cut our Rotterdam dock loading time in half and completely eliminated rear-axle overload citations across our 42 curtain-siders.',
        name: 'Pieter van Dijk',
        role: 'VP of Road Operations',
        company: 'NordFreight Logistics',
        fleetSize: '42 trucks · EU',
        initials: 'PD',
        isSample: true,
      },
      {
        id: 't2',
        quote:
          'Having conflict detection built straight into the dispatch board stopped double-booked tractors overnight. Our dispatchers onboarded in one afternoon.',
        name: 'Rachel Morales',
        role: 'Director of Dispatch',
        company: 'Kestrel Regional Haulage',
        fleetSize: '68 trucks · US',
        initials: 'RM',
        isSample: true,
      },
      {
        id: 't3',
        quote:
          'Fuel anomaly flags caught two leaking injectors in our first month, paying for our annual subscription before Q1 even closed.',
        name: 'Lukas Weber',
        role: 'Head of Fleet Maintenance',
        company: 'Vanguard ColdChain GmbH',
        fleetSize: '29 reefers · EU',
        initials: 'LW',
        isSample: true,
      },
    ] as TestimonialItem[],
  },

  // [PLACEHOLDER] Illustrative pricing tiers — update before commercial launch
  pricing: {
    eyebrow: 'Simple pricing',
    heading: 'Transparent plans that scale with every truck you add',
    subheading: 'Start small and unlock full dispatch, telemetry, and analytics as your fleet grows.',
    disclaimer: 'Sample placeholder pricing · All plans include onboarding support',
    monthlyLabel: 'Monthly',
    yearlyLabel: 'Yearly',
    yearlySavingsBadge: 'Save 20%',
    plans: [
      {
        id: 'starter',
        name: 'Starter',
        description: 'For growing regional carriers replacing spreadsheets.',
        monthlyPricePerTruck: 29,
        yearlyPricePerTruck: 23,
        ctaLabel: 'Book a demo',
        features: [
          'Up to 25 vehicles & drivers',
          'Fleet directory & document expiry alerts',
          'Shipment tracking & digital e-POD',
          'Maintenance work orders & reminders',
          'Standard CSV reporting',
        ],
      },
      {
        id: 'growth',
        name: 'Growth',
        description: 'Full visual load planning, dispatch, and live GPS control.',
        monthlyPricePerTruck: 49,
        yearlyPricePerTruck: 39,
        highlighted: true,
        badge: 'Most Popular',
        ctaLabel: 'Book a demo',
        features: [
          'Unlimited vehicles, drivers & depots',
          'Visual truck bay grid & load planning',
          'Kanban dispatch board with conflict checks',
          'Live GPS map, geofences & route playback',
          'Fuel anomaly alerts & PDF/CSV exports',
          'Role-based access control (4 roles)',
        ],
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        description: 'Custom ERP integrations, dedicated SLA, and multi-entity control.',
        monthlyPricePerTruck: null,
        yearlyPricePerTruck: null,
        ctaLabel: 'Contact sales',
        features: [
          'Everything in Growth',
          'Custom SAP / TMS & fuel card integrations',
          'Dedicated GPS ingestion & Reverb WebSockets',
          'Custom SSO, audit logs & data residency',
          'Dedicated solutions engineer & 99.9% SLA',
        ],
      },
    ] as PricingPlan[],
  },

  faq: {
    eyebrow: 'Frequently asked questions',
    heading: 'Answers to common rollout and security questions',
    items: [
      {
        id: 'hardware',
        question: 'Do we need to buy proprietary GPS hardware to use Waygrid?',
        answer:
          'No. Waygrid works out of the box with your existing ELD and telematics devices through our GPS ingestion API, or with mobile driver check-ins if you are just getting started.',
      },
      {
        id: 'gps-options',
        question: 'What GPS and telematics options are supported?',
        answer:
          'You can stream live coordinates directly from Samsara, Geotab, Webfleet, or custom OBD-II trackers via API key authentication to our tracking ingest endpoint, updating live vehicle positions and route playback automatically.',
      },
      {
        id: 'security',
        question: 'How does Waygrid keep fleet and customer data secure?',
        answer:
          'All sessions are protected with encrypted HTTPS transport, scoped bearer token authentication, granular role-based access control (Admin, Fleet Manager, Dispatcher, Driver), and full immutable activity logs for operational audits.',
      },
      {
        id: 'integrations',
        question: 'Can Waygrid connect to our ERP, fuel cards, or accounting tools?',
        answer:
          'Yes. Waygrid provides a clean versioned REST API (/api/v1) with OpenAPI documentation plus native webhook and CSV/PDF export workflows for SAP TM, WEX/DKV fuel cards, and customs EDI systems.',
      },
      {
        id: 'onboarding',
        question: 'How long does onboarding typically take?',
        answer:
          'Most fleets go live in a single day. Upload your vehicle list, depots, and driver roster, pick your trailer bay layout, and dispatchers can start planning loads immediately.',
      },
      {
        id: 'cancellation',
        question: 'Can we change plans or cancel at any time?',
        answer:
          'Yes. Monthly plans can be adjusted or cancelled before the next billing cycle with zero lock-in fees, and you can export all your shipment, maintenance, and fuel records at any time.',
      },
    ] as FaqItem[],
  },

  cta: {
    eyebrow: 'Ready for calmer dispatch days?',
    headline: 'See Waygrid running with your own lanes and fleet size',
    description:
      'Get a 20-minute live walkthrough of visual bay planning, conflict-free dispatch, and live GPS tracking tailored to your corridors.',
    primaryCta: 'Book a demo',
    secondaryCta: 'Explore live app',
    secondaryHref: '/login',
  },

  footer: {
    newsletterTitle: 'Operations brief, once a month',
    newsletterSubtitle: 'Practical playbooks on load utilization, HOS compliance, and fleet cost control.',
    newsletterPlaceholder: 'you@company.com',
    newsletterCta: 'Subscribe',
    columns: [
      {
        title: 'Product',
        links: [
          { label: 'Load Planning', href: '#showcase' },
          { label: 'Dispatch Board', href: '#features' },
          { label: 'Live GPS Tracking', href: '#features' },
          { label: 'Pricing', href: '#pricing' },
        ],
      },
      {
        title: 'Company',
        links: [
          { label: 'How it works', href: '#how-it-works' },
          { label: 'Customer stories', href: '#testimonials' },
          { label: 'Book a demo', href: '#cta' },
          { label: 'Open workspace', href: '/login' },
        ],
      },
      {
        title: 'Resources',
        links: [
          { label: 'FAQ', href: '#faq' },
          { label: 'API Docs (/docs)', href: 'http://127.0.0.1:8000/docs' },
          { label: 'HOS Compliance Guide', href: '#roles' },
          { label: 'Status', href: '#top' },
        ],
      },
      {
        title: 'Legal',
        links: [
          { label: 'Privacy Policy', href: '#top' },
          { label: 'Terms of Service', href: '#top' },
          { label: 'Security & GDPR', href: '#faq' },
          { label: 'DPA', href: '#top' },
        ],
      },
    ] as FooterColumn[],
  },

  demoModal: {
    title: 'Book a live Waygrid demo',
    subtitle: 'Tell us about your fleet and we will prepare a tailored walkthrough within one business day.',
    fleetSizes: [
      { value: '1-15', label: '1 – 15 trucks' },
      { value: '16-50', label: '16 – 50 trucks' },
      { value: '51-150', label: '51 – 150 trucks' },
      { value: '151-500', label: '151 – 500 trucks' },
      { value: '500+', label: '500+ trucks' },
    ],
    successTitle: 'Demo request received',
    successMessage:
      'Thanks! A Waygrid logistics specialist has logged your request and will reach out to your work email shortly.',
  },
} as const;
