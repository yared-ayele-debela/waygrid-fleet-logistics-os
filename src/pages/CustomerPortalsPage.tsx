import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Link2,
  Search,
  Send,
} from 'lucide-react';
import { useCustomerPortals } from '@/features/tracking/publicPortalHooks';
import { ErrorState, KpiCard, SkeletonCard, StatusBadge } from '@/components/shared';
import { useDebounce } from '@/hooks/useDebounce';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime, formatRelativeTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'in_transit', label: 'In Transit' },
  { id: 'delayed', label: 'Delayed' },
  { id: 'loading', label: 'Loading' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'delivered', label: 'Delivered' },
] as const;

export interface CustomerPortalsPageProps {
  embedded?: boolean;
}

export function CustomerPortalsPage({ embedded = false }: CustomerPortalsPageProps) {
  const addToast = useUIStore((s) => s.addToast);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const query = useCustomerPortals({
    q: debouncedSearch,
    status: statusFilter,
    page,
  });

  const handleCopy = (id: string, reference: string, url: string) => {
    void navigator.clipboard?.writeText(url);
    setCopiedId(id);
    addToast({
      title: `Tracking link copied (${reference})`,
      description: 'Customer can open this link without logging in.',
      variant: 'success',
    });
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  if (query.isError) {
    return (
      <ErrorState
        title="Unable to Load Customer Tracking Portals"
        message={query.error instanceof Error ? query.error.message : 'Server error.'}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const summary = query.data?.summary;
  const portals = query.data?.portals ?? [];
  const meta = query.data?.meta;
  const recentLogs = query.data?.recentLogs ?? [];

  return (
    <div className="space-y-6">
      {/* Header (omitted when embedded inside TrackingPage) */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Public Customer Tracking Portals
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage shareable tokenized tracking URLs, monitor customer views, and audit automated email/SMS/webhook milestone updates.
            </p>
          </div>

          <Link
            to="/track"
            target="_blank"
            rel="noopener noreferrer"
            className="haulora-btn-secondary text-xs"
          >
            <Globe className="h-4 w-4 text-brand-600" />
            Open Public Lookup (/track)
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Summary Strip */}
      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Active Tracking Links"
            value={summary?.activeLinks ?? 0}
            subtitle="Shareable without login"
            accent="brand"
            icon={<Link2 className="h-5 w-5" />}
          />
          <KpiCard
            title="Customer Portal Views"
            value={summary?.totalViews ?? 0}
            subtitle="Self-serve status lookups"
            accent="lime"
            icon={<Eye className="h-5 w-5" />}
          />
          <KpiCard
            title="Active Alert Subscribers"
            value={summary?.activeSubscriptions ?? 0}
            subtitle="Email, SMS & Webhooks"
            accent="brand"
            icon={<Bell className="h-5 w-5" />}
          />
          <KpiCard
            title="Alerts Delivered"
            value={summary?.notificationsSent ?? 0}
            subtitle={
              (summary?.notificationsFailed ?? 0) > 0
                ? `${summary?.notificationsFailed} failed deliveries`
                : '100% delivery health'
            }
            accent={(summary?.notificationsFailed ?? 0) > 0 ? 'rose' : 'lime'}
            icon={<Send className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Main Grid: Active Shared Links Table + Recent Notification Audit Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Shared Links Table */}
        <section className="haulora-card p-5 lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference or customer..."
                className="haulora-input pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-full bg-subtle p-1">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.id);
                    setPage(1);
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                    statusFilter === st.id
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-2.5 pr-3 font-semibold">Shipment &amp; Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Engagement</th>
                  <th className="px-3 py-2.5 font-semibold">Docs / Alerts</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {portals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted">
                      No active tracking portals match your filter.
                    </td>
                  </tr>
                ) : (
                  portals.map((item) => {
                    const shp = item.shipment;
                    if (!shp) return null;
                    return (
                      <tr key={item.id} className="hover:bg-subtle/40 transition-colors">
                        <td className="py-3 pr-3">
                          <Link
                            to={`/transportations/${shp.id}`}
                            className="font-bold text-brand-700 hover:underline dark:text-brand-300"
                          >
                            {shp.reference}
                          </Link>
                          <p className="text-[11px] text-ink">{shp.customerName ?? 'Customer'}</p>
                          <p className="text-[11px] text-muted">
                            {shp.originCity ?? 'Origin'} → {shp.destinationCity ?? 'Destination'}
                            {shp.vehiclePlate ? ` • ${shp.vehiclePlate}` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={shp.status} />
                          <p className="mt-1 text-[11px] text-muted">{shp.progressPercent}% complete</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-ink">{item.viewCount} views</p>
                          <p className="text-[11px] text-muted">
                            {item.lastViewedAt
                              ? `Seen ${formatRelativeTime(item.lastViewedAt)}`
                              : 'Not opened yet'}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-1 text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1">
                              <FileCheck2
                                className={cn(
                                  'h-3.5 w-3.5',
                                  shp.hasPod ? 'text-lime-600' : 'text-muted',
                                )}
                              />
                              {shp.hasPod ? 'BOL + POD ready' : 'BOL ready'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Bell className="h-3.5 w-3.5 text-brand-600" />
                              {shp.subscriptionsCount}{' '}
                              {shp.subscriptionsCount === 1 ? 'subscriber' : 'subscribers'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.id, shp.reference, item.shareUrl)}
                              className="haulora-btn-secondary px-2.5 py-1 text-[11px]"
                              title="Copy customer tracking URL"
                            >
                              {copiedId === item.id ? (
                                <Check className="h-3 w-3 text-lime-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              Copy
                            </button>
                            <a
                              href={`/track/${item.token}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="haulora-btn-primary px-2.5 py-1 text-[11px]"
                            >
                              Open
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {meta && meta.lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
              <span>
                Page {meta.currentPage} of {meta.lastPage} ({meta.total} portals)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={meta.currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="haulora-btn-secondary px-2.5 py-1 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={meta.currentPage >= meta.lastPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="haulora-btn-secondary px-2.5 py-1 text-xs"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Recent Automated Notification Deliveries */}
        <section className="haulora-card p-5 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Automated Alert Feed</h2>
              <p className="text-xs text-muted">Recent Email, SMS &amp; Webhook dispatches</p>
            </div>
            <Bell className="h-4 w-4 text-brand-600" />
          </div>

          {recentLogs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-subtle/40 p-5 text-center space-y-1.5">
              <p className="text-xs font-semibold text-ink">No milestone alerts dispatched yet</p>
              <p className="text-[11px] text-muted">
                Open any shipment to add email/SMS/webhook subscribers or click Test, or update a shipment status to In Transit, Delayed, or Delivered.
              </p>
            </div>
          ) : (
            <ul className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-border bg-subtle/40 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge
                        variant={
                          log.status === 'sent'
                            ? 'success'
                            : log.status === 'failed'
                              ? 'danger'
                              : 'info'
                        }
                        label={log.status.toUpperCase()}
                      />
                      <span className="font-bold uppercase text-ink">
                        {log.channel} • {log.event}
                      </span>
                    </div>
                    {log.shipmentReference && (
                      <Link
                        to={`/transportations/${log.shipmentId}`}
                        className="font-mono text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        {log.shipmentReference}
                      </Link>
                    )}
                  </div>
                  <p className="truncate font-mono text-[11px] text-muted">{log.recipient}</p>
                  {log.createdAt && (
                    <p className="text-[10px] text-muted">
                      {formatDateTime(log.sentAt ?? log.createdAt)}
                      {log.responseCode ? ` • HTTP ${log.responseCode}` : ''}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
