import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Gauge,
  Mail,
  MapPin,
  MessageSquare,
  Moon,
  Navigation,
  Package,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Sun,
  Truck,
} from 'lucide-react';
import { publicTrackingApi } from '@/api/publicTracking';
import { ApiError } from '@/api/errors';
import {
  usePublicSubscribeAlerts,
  usePublicTracking,
} from '@/features/tracking/publicPortalHooks';
import {
  MapView,
  SkeletonCard,
  SkeletonChart,
  StatusBadge,
  type MapMarkerItem,
  type MapRouteLine,
} from '@/components/shared';
import type { ShipmentNotificationEvent, ShipmentStopStatus } from '@/types';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime, formatDistance, formatRelativeTime, formatWeight } from '@/lib/format';
import { cn } from '@/lib/cn';

const MILESTONE_OPTIONS: Array<{
  id: ShipmentNotificationEvent;
  label: string;
  description: string;
}> = [
  { id: 'pickup', label: 'Pickup', description: 'When cargo departs origin facility' },
  { id: 'delay', label: 'Delay', description: 'Immediate advisory on corridor delays' },
  { id: 'delivery', label: 'Delivery', description: 'Arrival confirmation with POD link' },
];

function getStopBadgeVariant(status: ShipmentStopStatus) {
  switch (status) {
    case 'completed':
      return 'success' as const;
    case 'arrived':
      return 'info' as const;
    case 'approaching':
      return 'brand' as const;
    case 'delayed':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
}

function getStopTypeLabel(type: string): string {
  switch (type) {
    case 'pickup':
      return 'Pickup';
    case 'delivery':
      return 'Delivery';
    case 'customs':
      return 'Customs';
    case 'rest':
      return 'Rest Stop';
    default:
      return 'Checkpoint';
  }
}

function formatEtaCountdown(etaIso: string | null, status: string): string {
  if (!etaIso) return 'Pending schedule';
  if (status === 'delivered') return 'Delivered';
  const diffMs = new Date(etaIso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return 'Scheduled';
  if (diffMs <= 0) return 'Arriving soon';
  const totalMinutes = Math.round(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `In ~${days}d ${remHours}h`;
  }
  if (hours > 0) return `In ~${hours}h ${mins}m`;
  return `In ~${mins}m`;
}

export function PublicTrackingPage() {
  const { token = '' } = useParams();
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);

  const trackingQuery = usePublicTracking(token);
  const subscribeMutation = usePublicSubscribeAlerts(token);

  const [copied, setCopied] = useState(false);
  const [focusTruck, setFocusTruck] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    key?: number;
  } | null>(null);

  // Self-serve alert subscription state
  const [alertChannel, setAlertChannel] = useState<'email' | 'sms'>('email');
  const [alertRecipient, setAlertRecipient] = useState('');
  const [alertName, setAlertName] = useState('');
  const [alertEvents, setAlertEvents] = useState<ShipmentNotificationEvent[]>([
    'pickup',
    'delay',
    'delivery',
  ]);
  const [subscribeSuccess, setSubscribeSuccess] = useState<string | null>(null);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);

  const data = trackingQuery.data;

  const { mapMarkers, mapRoutes } = useMemo(() => {
    if (!data) {
      return { mapMarkers: [] as MapMarkerItem[], mapRoutes: [] as MapRouteLine[] };
    }

    const markers: MapMarkerItem[] = [];
    const routes: MapRouteLine[] = [];

    if (data.shipment.origin) {
      markers.push({
        id: 'origin',
        lat: data.shipment.origin.lat,
        lng: data.shipment.origin.lng,
        label: `Pickup: ${data.shipment.origin.city}`,
        sublabel: data.shipment.origin.address,
        status: 'loading',
      });
    }

    for (const stop of data.stops) {
      if (stop.type === 'pickup' || stop.type === 'delivery') continue;
      if (stop.lat != null && stop.lng != null) {
        markers.push({
          id: `stop-${stop.publicId}`,
          lat: stop.lat,
          lng: stop.lng,
          label: `${getStopTypeLabel(stop.type)}: ${stop.name}`,
          sublabel: stop.notes ?? stop.city ?? undefined,
          status: stop.status === 'completed' ? 'delivered' : stop.status === 'delayed' ? 'delayed' : 'scheduled',
        });
      }
    }

    if (data.shipment.destination) {
      markers.push({
        id: 'destination',
        lat: data.shipment.destination.lat,
        lng: data.shipment.destination.lng,
        label: `Delivery: ${data.shipment.destination.city}`,
        sublabel: data.shipment.destination.address,
        status: data.shipment.status === 'delivered' ? 'delivered' : 'scheduled',
      });
    }

    if (data.liveLocation) {
      markers.push({
        id: 'live-truck',
        lat: data.liveLocation.lat,
        lng: data.liveLocation.lng,
        label: data.shipment.vehicle
          ? `Truck ${data.shipment.vehicle.plate}`
          : `Shipment ${data.shipment.reference}`,
        sublabel: data.liveLocation.isLive
          ? 'Live GPS telemetry active'
          : 'Last reported corridor position',
        status: data.shipment.status === 'delayed' ? 'delayed' : data.shipment.status === 'delivered' ? 'delivered' : 'in_transit',
        speedKmh: data.liveLocation.speedKmh,
        eta: data.shipment.eta ? formatDateTime(data.shipment.eta) : undefined,
        selected: true,
      });
    }

    // Completed GPS trail or Origin -> Live Truck polyline
    if (data.routePoints.length >= 2) {
      const trailPositions = data.routePoints.map((p) => [p.lat, p.lng] as [number, number]);
      if (data.liveLocation) {
        trailPositions.push([data.liveLocation.lat, data.liveLocation.lng]);
      }
      routes.push({
        id: 'completed-trail',
        positions: trailPositions,
        color: data.shipment.status === 'delayed' ? '#EF4444' : '#7C3AED',
        dashed: false,
      });
    } else if (data.shipment.origin && data.liveLocation) {
      routes.push({
        id: 'traveled-leg',
        positions: [
          [data.shipment.origin.lat, data.shipment.origin.lng],
          [data.liveLocation.lat, data.liveLocation.lng],
        ],
        color: data.shipment.status === 'delayed' ? '#EF4444' : '#7C3AED',
        dashed: false,
      });
    }

    // Remaining leg Live Truck -> Destination (dashed)
    if (data.liveLocation && data.shipment.destination && data.shipment.status !== 'delivered') {
      routes.push({
        id: 'remaining-leg',
        positions: [
          [data.liveLocation.lat, data.liveLocation.lng],
          [data.shipment.destination.lat, data.shipment.destination.lng],
        ],
        color: '#64748B',
        dashed: true,
      });
    } else if (data.shipment.origin && data.shipment.destination && routes.length === 0) {
      routes.push({
        id: 'corridor',
        positions: [
          [data.shipment.origin.lat, data.shipment.origin.lng],
          [data.shipment.destination.lat, data.shipment.destination.lng],
        ],
        color: '#7C3AED',
        dashed: true,
      });
    }

    return { mapMarkers: markers, mapRoutes: routes };
  }, [data]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard is restricted
    }
  };

  const toggleEvent = (eventId: ShipmentNotificationEvent) => {
    setAlertEvents((prev) =>
      prev.includes(eventId)
        ? prev.length > 1
          ? prev.filter((e) => e !== eventId)
          : prev
        : [...prev, eventId],
    );
  };

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    setSubscribeSuccess(null);
    setSubscribeError(null);

    if (!alertRecipient.trim()) {
      setSubscribeError(
        alertChannel === 'email'
          ? 'Please enter an email address.'
          : 'Please enter a valid mobile phone number.',
      );
      return;
    }

    subscribeMutation.mutate(
      {
        channel: alertChannel,
        recipient: alertRecipient.trim(),
        recipientName: alertName.trim() || undefined,
        events: alertEvents,
      },
      {
        onSuccess: (sub) => {
          setSubscribeSuccess(
            `Subscribed ${sub.recipient} for ${sub.events.join(', ')} updates.`,
          );
          setAlertRecipient('');
          setAlertName('');
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            const firstFieldErr = Object.values(err.errors)[0]?.[0];
            setSubscribeError(firstFieldErr || err.message);
          } else {
            setSubscribeError(
              err instanceof Error ? err.message : 'Unable to save alert subscription.',
            );
          }
        },
      },
    );
  };

  const completedStopsCount =
    data?.stops.filter((s) => s.status === 'completed').length ?? 0;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Customer Portal Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-pill">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-ink">
                  {data?.carrier.companyName ?? 'Waygrid Logistics'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime-500 animate-pulse" />
                  Live Tracking
                </span>
              </div>
              <p className="text-[11px] text-muted">
                Public Customer Shipment Portal • No login required
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void trackingQuery.refetch()}
              disabled={trackingQuery.isFetching}
              className="haulora-btn-secondary px-3 py-1.5 text-xs"
              title="Refresh live location and ETA"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', trackingQuery.isFetching && 'animate-spin')}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="haulora-btn-secondary px-3 py-1.5 text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-lime-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Share Link</span>
                </>
              )}
            </button>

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

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Loading Skeleton */}
        {trackingQuery.isLoading && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
            <SkeletonChart heightClass="h-96" />
          </div>
        )}

        {/* Invalid / Revoked / Expired Token State */}
        {trackingQuery.isError && !trackingQuery.isLoading && (
          <div className="haulora-card mx-auto max-w-lg p-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-ink">
                {trackingQuery.error instanceof ApiError &&
                trackingQuery.error.code === 'TRACKING_LINK_EXPIRED'
                  ? 'Tracking Link Expired'
                  : trackingQuery.error instanceof ApiError &&
                      trackingQuery.error.code === 'TRACKING_LINK_REVOKED'
                    ? 'Tracking Link Revoked'
                    : 'Tracking Link Not Found'}
              </h1>
              <p className="text-sm text-muted">
                {trackingQuery.error instanceof Error
                  ? trackingQuery.error.message
                  : 'We could not locate an active shipment for this tracking link. Please check the URL or request a fresh link from your dispatcher.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void trackingQuery.refetch()}
                className="haulora-btn-primary text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try Again
              </button>
              <Link to="/" className="haulora-btn-secondary text-xs">
                Back to Home
              </Link>
            </div>
          </div>
        )}

        {/* Loaded Live Tracking Portal */}
        {data && (
          <>
            {/* Delay Advisory Banner */}
            {data.shipment.status === 'delayed' && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="text-sm font-bold">Delay Advisory Active</p>
                    <p className="text-xs opacity-90">
                      This shipment is currently experiencing a transit delay. Live ETA below is automatically recalculated from truck GPS telemetry.
                    </p>
                  </div>
                </div>
                <StatusBadge status="delayed" label="Delayed" />
              </div>
            )}

            {/* Hero Status & ETA Card */}
            <section className="haulora-card overflow-hidden">
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Shipment
                      </span>
                      <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                        {data.shipment.reference}
                      </h1>
                      <StatusBadge status={data.shipment.status} size="md" />
                    </div>
                    <p className="text-sm text-muted">
                      Consignee: <strong className="text-ink">{data.shipment.customerName}</strong>
                      {data.shipment.origin && data.shipment.destination && (
                        <>
                          {' '}
                          • {data.shipment.origin.city}, {data.shipment.origin.country} →{' '}
                          {data.shipment.destination.city}, {data.shipment.destination.country}
                        </>
                      )}
                    </p>
                  </div>

                  {/* Live ETA Callout */}
                  <div className="rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 dark:border-brand-800/70 dark:bg-brand-950/40 min-w-[230px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                        {data.shipment.status === 'delivered' ? 'Delivered At' : 'Estimated Arrival (ETA)'}
                      </span>
                      <StatusBadge
                        variant={
                          data.shipment.etaStatus === 'delivered'
                            ? 'success'
                            : data.shipment.etaStatus === 'delayed'
                              ? 'danger'
                              : data.shipment.etaStatus === 'on_time'
                                ? 'brand'
                                : 'info'
                        }
                        label={
                          data.shipment.etaStatus === 'on_time'
                            ? 'On Time'
                            : data.shipment.etaStatus === 'delayed'
                              ? 'Delayed'
                              : data.shipment.etaStatus === 'delivered'
                                ? 'Delivered'
                                : 'Scheduled'
                        }
                      />
                    </div>
                    <p className="mt-1 text-base font-bold text-ink">
                      {data.shipment.eta ? formatDateTime(data.shipment.eta) : 'TBD'}
                    </p>
                    <p className="text-xs text-muted">
                      {formatEtaCountdown(data.shipment.eta, data.shipment.status)}
                      {data.shipment.status !== 'delivered' &&
                        ` • ${formatDistance(data.shipment.remainingKm)} remaining`}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted">
                      {data.shipment.origin?.city ?? 'Origin'} →{' '}
                      {data.shipment.destination?.city ?? 'Destination'}
                    </span>
                    <span className="font-bold text-ink">
                      {data.shipment.progressPercent}% Complete ({completedStopsCount}/{data.stops.length}{' '}
                      stops)
                    </span>
                  </div>
                  <div
                    className="h-3 w-full overflow-hidden rounded-full bg-subtle"
                    role="progressbar"
                    aria-valuenow={data.shipment.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        data.shipment.status === 'delivered'
                          ? 'bg-lime-500'
                          : data.shipment.status === 'delayed'
                            ? 'bg-rose-500'
                            : 'bg-brand-600',
                      )}
                      style={{ width: `${Math.min(100, Math.max(4, data.shipment.progressPercent))}%` }}
                    />
                  </div>
                </div>

                {/* Key Telemetry & Cargo Strip */}
                <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-subtle/40 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                      <Truck className="h-3.5 w-3.5 text-brand-600" />
                      Assigned Vehicle
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {data.shipment.vehicle?.plate ?? 'Assigning'}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {data.shipment.vehicle
                        ? `${data.shipment.vehicle.make} ${data.shipment.vehicle.model}`
                        : 'Pending dispatch'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-subtle/40 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                      <Gauge className="h-3.5 w-3.5 text-brand-600" />
                      Live Speed
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {data.liveLocation ? `${Math.round(data.liveLocation.speedKmh)} km/h` : '—'}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {data.liveLocation?.recordedAt
                        ? `Ping ${formatRelativeTime(data.liveLocation.recordedAt)}`
                        : 'Awaiting GPS ping'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-subtle/40 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                      <MapPin className="h-3.5 w-3.5 text-lime-600" />
                      Total Corridor
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {formatDistance(data.shipment.distanceKm)}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {data.shipment.driverDisplayName
                        ? `Driver: ${data.shipment.driverDisplayName}`
                        : 'Carrier managed'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-subtle/40 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                      <Package className="h-3.5 w-3.5 text-lime-600" />
                      Cargo Manifest
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {formatWeight(data.shipment.totalWeightKg)}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {data.shipment.freightUnitsCount} units • {data.shipment.totalPallets} pallets
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Live Map + Multi-Stop Progress */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Live Truck Map */}
              <section className="haulora-card p-5 lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-ink">Live Truck Location</h2>
                    <p className="text-xs text-muted">
                      {data.liveLocation
                        ? `Coordinates ${data.liveLocation.lat.toFixed(4)}, ${data.liveLocation.lng.toFixed(4)} • Auto-updates every 15s`
                        : 'Corridor overview map'}
                    </p>
                  </div>
                  {data.liveLocation && (
                    <button
                      type="button"
                      onClick={() =>
                        setFocusTruck({
                          lat: data.liveLocation!.lat,
                          lng: data.liveLocation!.lng,
                          zoom: 9,
                          key: Date.now(),
                        })
                      }
                      className="haulora-btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Crosshair className="h-3.5 w-3.5 text-brand-600" />
                      Focus Truck
                    </button>
                  )}
                </div>

                <MapView
                  markers={mapMarkers}
                  routes={mapRoutes}
                  focusPoint={focusTruck}
                  heightClass="h-[360px]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted pt-1">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                      Origin / Stop
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
                      Live Truck
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-lime-500" />
                      Delivered
                    </span>
                  </div>
                  <span>
                    Last synced {formatRelativeTime(data.trackingLink.refreshedAt)}
                  </span>
                </div>
              </section>

              {/* Stop Progress Stepper */}
              <section className="haulora-card p-5 lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-ink">Stop Progress</h2>
                    <p className="text-xs text-muted">
                      {completedStopsCount} of {data.stops.length} stops completed
                    </p>
                  </div>
                  <Navigation className="h-4 w-4 text-brand-600" />
                </div>

                <ol className="relative ml-3 space-y-4 border-l-2 border-border pl-5">
                  {data.stops.map((stop) => {
                    const isCompleted = stop.status === 'completed';
                    const isDelayed = stop.status === 'delayed';
                    const isActive = stop.status === 'arrived' || stop.status === 'approaching';

                    return (
                      <li key={stop.publicId} className="relative">
                        <span
                          className={cn(
                            'absolute -left-[27px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white dark:border-slate-900',
                            isCompleted
                              ? 'bg-lime-500 text-white'
                              : isDelayed
                                ? 'bg-rose-500 text-white ring-4 ring-rose-100 dark:ring-rose-950'
                                : isActive
                                  ? 'bg-brand-600 text-white ring-4 ring-brand-100 dark:ring-brand-950'
                                  : 'bg-slate-300 dark:bg-slate-700',
                          )}
                        />
                        <div className="rounded-xl border border-border bg-subtle/40 p-3 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                              Stop {stop.sequence} • {getStopTypeLabel(stop.type)}
                            </span>
                            <StatusBadge
                              variant={getStopBadgeVariant(stop.status)}
                              status={stop.status}
                            />
                          </div>
                          <p className="text-sm font-semibold text-ink">{stop.name}</p>
                          {(stop.address || stop.city) && (
                            <p className="text-xs text-muted">
                              {[stop.address, stop.city, stop.country].filter(Boolean).join(', ')}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-muted">
                            {stop.actualArrivalAt ? (
                              <span className="font-medium text-lime-700 dark:text-lime-300">
                                Actual: {formatDateTime(stop.actualArrivalAt)}
                              </span>
                            ) : stop.plannedArrivalAt ? (
                              <span>Planned: {formatDateTime(stop.plannedArrivalAt)}</span>
                            ) : null}
                            {stop.actualDepartureAt && (
                              <span>Departed: {formatDateTime(stop.actualDepartureAt)}</span>
                            )}
                          </div>
                          {stop.notes && (
                            <p className="text-[11px] italic text-muted">{stop.notes}</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </div>

            {/* Downloadable BOL/POD + Verified e-POD + Self-Serve Alerts */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* BOL & POD Downloads */}
              <section className="haulora-card p-5 lg:col-span-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-brand-600" />
                    <h2 className="text-base font-semibold text-ink">BOL &amp; POD Documents</h2>
                  </div>
                  <ShieldCheck className="h-4 w-4 text-lime-600" />
                </div>

                {!data.documents.allowed ? (
                  <p className="rounded-xl border border-border bg-subtle/40 p-3 text-xs text-muted">
                    Document downloads are currently restricted for this link. Contact your carrier representative if you require BOL/POD copies.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {/* Official BOL Download */}
                    {data.documents.bolPdfUrl && (
                      <div className="rounded-xl border border-border bg-subtle/40 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-ink">
                              Bill of Lading (BOL)
                            </p>
                            <p className="text-[11px] text-muted">
                              Official carrier manifest • PDF
                            </p>
                          </div>
                          <StatusBadge label="BOL" variant="brand" dot={false} />
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={data.documents.bolPdfUrl}
                            download
                            className="haulora-btn-primary flex-1 py-1.5 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download BOL
                          </a>
                          <a
                            href={publicTrackingApi.getPublicDocumentUrl(
                              data.documents.bolPdfUrl,
                              true,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="haulora-btn-secondary px-3 py-1.5 text-xs"
                            title="Preview BOL in new tab"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Official POD Download */}
                    <div className="rounded-xl border border-border bg-subtle/40 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-ink">
                            Proof of Delivery (POD)
                          </p>
                          <p className="text-[11px] text-muted">
                            {data.documents.podPdfUrl
                              ? 'Signed e-POD certificate • PDF'
                              : 'Available once cargo is delivered & signed'}
                          </p>
                        </div>
                        <StatusBadge
                          label={data.documents.podPdfUrl ? 'Ready' : 'Pending'}
                          variant={data.documents.podPdfUrl ? 'success' : 'neutral'}
                          dot={false}
                        />
                      </div>
                      {data.documents.podPdfUrl ? (
                        <div className="flex items-center gap-2">
                          <a
                            href={data.documents.podPdfUrl}
                            download
                            className="haulora-btn-lime flex-1 py-1.5 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download POD
                          </a>
                          <a
                            href={publicTrackingApi.getPublicDocumentUrl(
                              data.documents.podPdfUrl,
                              true,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="haulora-btn-secondary px-3 py-1.5 text-xs"
                            title="Preview POD in new tab"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="haulora-btn-secondary w-full py-1.5 text-xs opacity-60"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Awaiting Delivery Signature
                        </button>
                      )}
                    </div>

                    {/* Additional Uploaded Customer Documents */}
                    {data.documents.files.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                          Attached Shipment Files
                        </p>
                        <ul className="space-y-2">
                          {data.documents.files.map((doc) => (
                            <li
                              key={doc.publicId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-ink">
                                  {doc.name}
                                </p>
                                <p className="text-[11px] text-muted">
                                  {doc.type} • {doc.sizeKb} KB
                                </p>
                              </div>
                              {doc.downloadUrl && (
                                <a
                                  href={doc.downloadUrl}
                                  download
                                  className="rounded-lg border border-border p-1.5 text-muted hover:border-brand-400 hover:text-brand-600"
                                  title={`Download ${doc.name}`}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Verified e-POD Visual Preview when delivered */}
                {data.proofOfDelivery && (
                  <div className="rounded-2xl border border-lime-300 bg-lime-50/70 p-3.5 dark:border-lime-900 dark:bg-lime-950/30 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-lime-800 dark:text-lime-300">
                      <FileCheck2 className="h-4 w-4" />
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Verified e-POD
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-ink">
                      Signed by {data.proofOfDelivery.signedBy}
                    </p>
                    {data.proofOfDelivery.deliveredAt && (
                      <p className="text-[11px] text-muted">
                        {formatDateTime(data.proofOfDelivery.deliveredAt)}
                      </p>
                    )}
                    {data.proofOfDelivery.notes && (
                      <p className="text-xs text-muted">{data.proofOfDelivery.notes}</p>
                    )}
                    {data.proofOfDelivery.signatureUrl && (
                      <div className="rounded-xl border border-border bg-white p-2">
                        <img
                          src={data.proofOfDelivery.signatureUrl}
                          alt={`Signature by ${data.proofOfDelivery.signedBy}`}
                          className="max-h-20 w-full object-contain"
                        />
                      </div>
                    )}
                    {data.proofOfDelivery.photoUrl && (
                      <a
                        href={data.proofOfDelivery.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block overflow-hidden rounded-xl border border-border"
                      >
                        <img
                          src={data.proofOfDelivery.photoUrl}
                          alt={`Delivery photo for ${data.shipment.reference}`}
                          className="max-h-32 w-full object-cover"
                        />
                        <span className="flex items-center justify-center gap-1 bg-card py-1 text-[11px] font-medium text-brand-600">
                          View Dock Photo <ExternalLink className="h-3 w-3" />
                        </span>
                      </a>
                    )}
                  </div>
                )}
              </section>

              {/* Self-Serve Automated Email & SMS Alerts */}
              <section className="haulora-card p-5 lg:col-span-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-brand-600" />
                  <div>
                    <h2 className="text-base font-semibold text-ink">Get Automated Updates</h2>
                    <p className="text-xs text-muted">
                      Receive instant alerts on pickup, delay, and delivery
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubscribe} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-subtle p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAlertChannel('email');
                        setSubscribeError(null);
                      }}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors',
                        alertChannel === 'email'
                          ? 'bg-card text-brand-600 shadow-sm'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAlertChannel('sms');
                        setSubscribeError(null);
                      }}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors',
                        alertChannel === 'sms'
                          ? 'bg-card text-brand-600 shadow-sm'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      SMS
                    </button>
                  </div>

                  <label className="block text-xs font-medium text-ink">
                    {alertChannel === 'email' ? 'Email Address' : 'Mobile Phone (with country code)'}
                    <input
                      type={alertChannel === 'email' ? 'email' : 'tel'}
                      required
                      value={alertRecipient}
                      onChange={(e) => setAlertRecipient(e.target.value)}
                      placeholder={
                        alertChannel === 'email' ? 'receiving@company.com' : '+1 555 019 2834'
                      }
                      className="haulora-input mt-1 text-xs"
                    />
                  </label>

                  <label className="block text-xs font-medium text-ink">
                    Contact Name <span className="font-normal text-muted">(optional)</span>
                    <input
                      type="text"
                      value={alertName}
                      onChange={(e) => setAlertName(e.target.value)}
                      placeholder="Dock Receiving Desk"
                      className="haulora-input mt-1 text-xs"
                    />
                  </label>

                  <fieldset className="space-y-1.5">
                    <legend className="text-xs font-medium text-ink">Alert Milestones</legend>
                    <div className="space-y-1.5">
                      {MILESTONE_OPTIONS.map((opt) => {
                        const checked = alertEvents.includes(opt.id);
                        return (
                          <label
                            key={opt.id}
                            className={cn(
                              'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors',
                              checked
                                ? 'border-brand-400 bg-brand-50/50 dark:border-brand-700 dark:bg-brand-950/30'
                                : 'border-border bg-subtle/40',
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEvent(opt.id)}
                                className="h-3.5 w-3.5 rounded border-border text-brand-600 focus:ring-brand-500"
                              />
                              <div>
                                <span className="font-semibold text-ink">{opt.label}</span>
                                <p className="text-[11px] text-muted">{opt.description}</p>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  {subscribeError && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                      {subscribeError}
                    </p>
                  )}

                  {subscribeSuccess && (
                    <div className="flex items-start gap-2 rounded-xl border border-lime-300 bg-lime-50 px-3 py-2 text-xs text-lime-800 dark:border-lime-900 dark:bg-lime-950/40 dark:text-lime-300">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{subscribeSuccess}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={subscribeMutation.isPending}
                    className="haulora-btn-primary w-full text-xs"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    {subscribeMutation.isPending ? 'Subscribing...' : 'Subscribe to Milestone Alerts'}
                  </button>
                </form>
              </section>

              {/* Cargo Manifest & Timeline */}
              <section className="haulora-card p-5 lg:col-span-4 space-y-5">
                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-ink">
                    Cargo Manifest ({data.freightUnits.length})
                  </h2>
                  {data.freightUnits.length === 0 ? (
                    <p className="text-xs text-muted">Consolidated freight load.</p>
                  ) : (
                    <ul className="space-y-2">
                      {data.freightUnits.map((unit) => (
                        <li
                          key={unit.reference}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-subtle/40 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">
                              {unit.description}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              <span>#{unit.reference}</span>
                              <span>• {unit.pallets} pallets</span>
                              {unit.temperatureControlled && (
                                <span className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400">
                                  <Snowflake className="h-3 w-3" /> Cold
                                </span>
                              )}
                              {unit.fragile && (
                                <span className="text-amber-600 dark:text-amber-400">• Fragile</span>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-ink">
                            {formatWeight(unit.weightKg)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-border pt-4 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">Activity Log</h3>
                  <ol className="space-y-2.5">
                    {data.timeline.slice(-5).reverse().map((evt) => (
                      <li key={evt.id} className="flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{evt.description}</p>
                          {evt.occurredAt && (
                            <p className="text-[11px] text-muted">
                              {formatDateTime(evt.occurredAt)}
                            </p>
                          )}
                        </div>
                        {evt.status && <StatusBadge status={evt.status} />}
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="mx-auto mt-8 max-w-6xl border-t border-border/60 px-4 py-6 text-center text-xs text-muted sm:px-6">
        Powered by {data?.carrier.companyName ?? 'Waygrid'} Public Customer Tracking Portal • Live GPS telemetry &amp; automated milestone alerts
      </footer>
    </div>
  );
}
