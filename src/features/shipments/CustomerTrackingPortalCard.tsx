import { useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Webhook,
} from 'lucide-react';
import {
  useCreateNotificationSubscription,
  useCreateOrRotateTrackingLink,
  useCreateShipmentStop,
  useDeleteNotificationSubscription,
  useDeleteShipmentStop,
  useRevokeTrackingLink,
  useShipmentTrackingPortal,
  useTestNotificationSubscription,
  useUpdateNotificationSubscription,
  useUpdateShipmentStop,
  useUpdateTrackingLink,
} from '@/features/tracking/publicPortalHooks';
import { StatusBadge } from '@/components/shared';
import type {
  ShipmentNotificationChannel,
  ShipmentNotificationEvent,
  ShipmentStopStatus,
  ShipmentStopType,
} from '@/types';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime, formatRelativeTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const ALL_EVENTS: ShipmentNotificationEvent[] = ['pickup', 'delay', 'delivery'];
const STOP_STATUSES: ShipmentStopStatus[] = [
  'pending',
  'approaching',
  'arrived',
  'completed',
  'delayed',
  'skipped',
];
const STOP_TYPES: ShipmentStopType[] = ['pickup', 'waypoint', 'customs', 'rest', 'delivery'];

export interface CustomerTrackingPortalCardProps {
  shipmentId: string;
  canManage: boolean;
}

export function CustomerTrackingPortalCard({
  shipmentId,
  canManage,
}: CustomerTrackingPortalCardProps) {
  const addToast = useUIStore((s) => s.addToast);
  const portalQuery = useShipmentTrackingPortal(shipmentId);

  const createOrRotateMutation = useCreateOrRotateTrackingLink(shipmentId);
  const updateLinkMutation = useUpdateTrackingLink(shipmentId);
  const revokeLinkMutation = useRevokeTrackingLink(shipmentId);
  const createStopMutation = useCreateShipmentStop(shipmentId);
  const updateStopMutation = useUpdateShipmentStop(shipmentId);
  const deleteStopMutation = useDeleteShipmentStop(shipmentId);
  const createSubMutation = useCreateNotificationSubscription(shipmentId);
  const updateSubMutation = useUpdateNotificationSubscription(shipmentId);
  const deleteSubMutation = useDeleteNotificationSubscription(shipmentId);
  const testSubMutation = useTestNotificationSubscription(shipmentId);

  const [activeTab, setActiveTab] = useState<'link' | 'stops' | 'notifications'>('link');
  const [copied, setCopied] = useState(false);

  // Add Stop Form state
  const [showAddStop, setShowAddStop] = useState(false);
  const [stopType, setStopType] = useState<ShipmentStopType>('waypoint');
  const [stopName, setStopName] = useState('');
  const [stopCity, setStopCity] = useState('');
  const [stopNotes, setStopNotes] = useState('');

  // Add Subscription Form state
  const [channel, setChannel] = useState<ShipmentNotificationChannel>('email');
  const [recipient, setRecipient] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [events, setEvents] = useState<ShipmentNotificationEvent[]>([
    'pickup',
    'delay',
    'delivery',
  ]);

  const overview = portalQuery.data;
  const link = overview?.trackingLink ?? null;
  const stops = overview?.stops ?? [];
  const subscriptions = overview?.subscriptions ?? [];
  const logs = overview?.notificationLogs ?? [];

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      addToast({
        title: 'Tracking URL copied',
        description: 'Share this link with your customer — no login required.',
        variant: 'success',
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({
        title: 'Copy failed',
        description: 'Copy the link manually from the input field.',
        variant: 'warning',
      });
    }
  };

  const toggleEvent = (evt: ShipmentNotificationEvent) => {
    setEvents((prev) =>
      prev.includes(evt)
        ? prev.length > 1
          ? prev.filter((e) => e !== evt)
          : prev
        : [...prev, evt],
    );
  };

  const handleAddStop = (e: FormEvent) => {
    e.preventDefault();
    if (!stopName.trim()) return;
    createStopMutation.mutate(
      {
        type: stopType,
        name: stopName.trim(),
        city: stopCity.trim() || undefined,
        notes: stopNotes.trim() || undefined,
      },
      {
        onSuccess: () => {
          setStopName('');
          setStopCity('');
          setStopNotes('');
          setShowAddStop(false);
          addToast({
            title: 'Stop added',
            description: 'Customer tracking portal stop progress updated.',
            variant: 'success',
          });
        },
        onError: (err) =>
          addToast({
            title: 'Could not add stop',
            description: err instanceof Error ? err.message : 'Validation failed.',
            variant: 'error',
          }),
      },
    );
  };

  const handleAddSubscription = (e: FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) return;
    createSubMutation.mutate(
      {
        channel,
        recipient: recipient.trim(),
        recipientName: recipientName.trim() || undefined,
        webhookSecret: channel === 'webhook' ? webhookSecret.trim() || undefined : undefined,
        events,
      },
      {
        onSuccess: (created) => {
          setRecipient('');
          setRecipientName('');
          setWebhookSecret('');
          addToast({
            title: 'Customer alert rule saved',
            description: `${created.channel.toUpperCase()} notifications enabled for ${created.recipient}.`,
            variant: 'success',
          });
        },
        onError: (err) =>
          addToast({
            title: 'Failed to save notification rule',
            description: err instanceof Error ? err.message : 'Check recipient format.',
            variant: 'error',
          }),
      },
    );
  };

  return (
    <section className="haulora-card p-5 space-y-5">
      {/* Section Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">
              Public Customer Tracking Portal &amp; Automated Alerts
            </h2>
            <p className="text-xs text-muted">
              Tokenized live tracking URL (no login), stop progress, BOL/POD downloads, and email/SMS/webhook updates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-full border border-border bg-subtle/60 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
              activeTab === 'link'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-muted hover:text-ink',
            )}
          >
            Tracking Link
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stops')}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
              activeTab === 'stops'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-muted hover:text-ink',
            )}
          >
            Stops ({stops.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
              activeTab === 'notifications'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-muted hover:text-ink',
            )}
          >
            Alerts ({subscriptions.length})
          </button>
        </div>
      </div>

      {portalQuery.isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-subtle/60" />
      ) : (
        <>
          {/* TAB 1: Shareable Tracking Link */}
          {activeTab === 'link' && (
            <div className="space-y-4">
              {link && link.isAccessible ? (
                <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-4 dark:border-brand-800/60 dark:bg-brand-950/20 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge variant="success" label="Active Public Link" />
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Eye className="h-3.5 w-3.5" />
                        {link.viewCount} customer {link.viewCount === 1 ? 'view' : 'views'}
                        {link.lastViewedAt && ` • Last viewed ${formatRelativeTime(link.lastViewedAt)}`}
                      </span>
                    </div>
                    {link.expiresAt && (
                      <span className="text-[11px] text-muted">
                        Expires {formatDateTime(link.expiresAt)}
                      </span>
                    )}
                  </div>

                  {/* Copyable URL row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-1 min-w-[240px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
                      <Link2 className="h-4 w-4 shrink-0 text-brand-600" />
                      <input
                        type="text"
                        readOnly
                        value={link.shareUrl}
                        aria-label="Shareable customer tracking URL"
                        className="w-full bg-transparent font-mono text-xs text-ink focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(link.shareUrl)}
                      className="haulora-btn-primary py-2 text-xs"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy Link'}
                    </button>
                    <a
                      href={`/track/${link.token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="haulora-btn-secondary py-2 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Portal
                    </a>
                  </div>

                  {/* Link Controls */}
                  {canManage && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={link.allowDocuments}
                          disabled={updateLinkMutation.isPending}
                          onChange={(e) =>
                            updateLinkMutation.mutate(
                              { allowDocuments: e.target.checked },
                              {
                                onSuccess: () =>
                                  addToast({
                                    title: 'Portal permissions updated',
                                    description: e.target.checked
                                      ? 'Customers can download BOL & POD without login.'
                                      : 'Public BOL & POD downloads disabled.',
                                    variant: 'success',
                                  }),
                              },
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-border text-brand-600 focus:ring-brand-500"
                        />
                        <FileText className="h-3.5 w-3.5 text-muted" />
                        Allow downloadable BOL &amp; POD without login
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={createOrRotateMutation.isPending}
                          onClick={() =>
                            createOrRotateMutation.mutate(
                              { rotate: true },
                              {
                                onSuccess: () =>
                                  addToast({
                                    title: 'Tracking token rotated',
                                    description: 'Previous URL revoked; new shareable link generated.',
                                    variant: 'success',
                                  }),
                              },
                            )
                          }
                          className="haulora-btn-secondary px-3 py-1.5 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Rotate Token
                        </button>
                        <button
                          type="button"
                          disabled={revokeLinkMutation.isPending}
                          onClick={() =>
                            revokeLinkMutation.mutate(undefined, {
                              onSuccess: () =>
                                addToast({
                                  title: 'Tracking link revoked',
                                  description: 'External access disabled immediately.',
                                  variant: 'warning',
                                }),
                            })
                          }
                          className="rounded-full border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          Revoke
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-border bg-subtle/40 p-5">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-ink">
                      {link ? 'Tracking link is currently revoked or expired' : 'No active public tracking link'}
                    </p>
                    <p className="text-xs text-muted">
                      Generate a secure tokenized URL so customers can view live truck GPS, ETA, stops, and BOL/POD without calling dispatch.
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      disabled={createOrRotateMutation.isPending}
                      onClick={() =>
                        createOrRotateMutation.mutate(
                          { rotate: true, allowDocuments: true },
                          {
                            onSuccess: () =>
                              addToast({
                                title: 'Public tracking link created',
                                description: 'Shareable customer URL is now active.',
                                variant: 'success',
                              }),
                          },
                        )
                      }
                      className="haulora-btn-primary text-xs"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Generate Tracking Link
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Multi-Stop Progress Manager */}
          {activeTab === 'stops' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted">
                  Updating a stop to <strong>Delayed</strong> or completing Pickup/Delivery automatically triggers customer notifications.
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setShowAddStop((v) => !v)}
                    className="haulora-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Stop
                  </button>
                )}
              </div>

              {showAddStop && canManage && (
                <form
                  onSubmit={handleAddStop}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-subtle/50 p-4 sm:grid-cols-12"
                >
                  <label className="sm:col-span-3 text-xs font-medium text-ink">
                    Stop Type
                    <select
                      value={stopType}
                      onChange={(e) => setStopType(e.target.value as ShipmentStopType)}
                      className="haulora-input mt-1 text-xs"
                    >
                      {STOP_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sm:col-span-4 text-xs font-medium text-ink">
                    Facility / Checkpoint Name
                    <input
                      required
                      value={stopName}
                      onChange={(e) => setStopName(e.target.value)}
                      placeholder="Customs Clearance Hub"
                      className="haulora-input mt-1 text-xs"
                    />
                  </label>
                  <label className="sm:col-span-3 text-xs font-medium text-ink">
                    City
                    <input
                      value={stopCity}
                      onChange={(e) => setStopCity(e.target.value)}
                      placeholder="Frankfurt"
                      className="haulora-input mt-1 text-xs"
                    />
                  </label>
                  <div className="sm:col-span-2 flex items-end">
                    <button
                      type="submit"
                      disabled={createStopMutation.isPending}
                      className="haulora-btn-primary w-full py-2 text-xs"
                    >
                      Save
                    </button>
                  </div>
                  <label className="sm:col-span-12 text-xs font-medium text-ink">
                    Notes <span className="font-normal text-muted">(optional)</span>
                    <input
                      value={stopNotes}
                      onChange={(e) => setStopNotes(e.target.value)}
                      placeholder="Gate instructions or checkpoint remarks..."
                      className="haulora-input mt-1 text-xs"
                    />
                  </label>
                </form>
              )}

              {stops.length === 0 ? (
                <p className="rounded-xl border border-border bg-subtle/40 p-4 text-xs text-muted">
                  No custom stops added yet — origin pickup and destination delivery are shown automatically on the public portal.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {stops.map((stop) => (
                    <li
                      key={stop.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-subtle/40 px-3.5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                          {stop.sequence}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-xs font-bold text-ink">{stop.name}</p>
                            <StatusBadge label={stop.type.toUpperCase()} variant="neutral" dot={false} />
                          </div>
                          <p className="text-[11px] text-muted">
                            <MapPin className="mr-1 inline h-3 w-3" />
                            {[stop.city, stop.country].filter(Boolean).join(', ') || 'Corridor stop'}
                            {stop.actualArrivalAt
                              ? ` • Arrived ${formatDateTime(stop.actualArrivalAt)}`
                              : stop.plannedArrivalAt
                                ? ` • Planned ${formatDateTime(stop.plannedArrivalAt)}`
                                : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {canManage ? (
                          <select
                            aria-label={`Status for stop ${stop.name}`}
                            value={stop.status}
                            disabled={updateStopMutation.isPending}
                            onChange={(e) =>
                              updateStopMutation.mutate(
                                {
                                  stopId: stop.id,
                                  input: { status: e.target.value as ShipmentStopStatus },
                                },
                                {
                                  onSuccess: () =>
                                    addToast({
                                      title: 'Stop status updated',
                                      description: `${stop.name} marked ${e.target.value}.`,
                                      variant: 'success',
                                    }),
                                },
                              )
                            }
                            className="haulora-input w-auto rounded-full py-1 text-xs font-semibold"
                          >
                            {STOP_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st.toUpperCase()}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge status={stop.status} />
                        )}

                        {canManage && stop.type !== 'pickup' && stop.type !== 'delivery' && (
                          <button
                            type="button"
                            onClick={() => deleteStopMutation.mutate(stop.id)}
                            aria-label={`Remove stop ${stop.name}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* TAB 3: Automated Email / SMS / Webhook Notifications & Delivery Log */}
          {activeTab === 'notifications' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: Add Subscription & Active Subscribers */}
              <div className="space-y-4 lg:col-span-7">
                {canManage && (
                  <form
                    onSubmit={handleAddSubscription}
                    className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">
                        Add Automated Customer Notification
                      </span>
                      <div className="flex items-center gap-1 rounded-lg bg-card p-0.5 border border-border">
                        {(['email', 'sms', 'webhook'] as const).map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setChannel(ch)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                              channel === ch
                                ? 'bg-brand-600 text-white'
                                : 'text-muted hover:text-ink',
                            )}
                          >
                            {ch === 'email' && <Mail className="h-3 w-3" />}
                            {ch === 'sms' && <MessageSquare className="h-3 w-3" />}
                            {ch === 'webhook' && <Webhook className="h-3 w-3" />}
                            {ch.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="text-xs font-medium text-ink">
                        {channel === 'email'
                          ? 'Customer Email'
                          : channel === 'sms'
                            ? 'Customer Mobile Number'
                            : 'Webhook Endpoint URL'}
                        <input
                          required
                          type={
                            channel === 'email' ? 'email' : channel === 'webhook' ? 'url' : 'tel'
                          }
                          value={recipient}
                          onChange={(e) => setRecipient(e.target.value)}
                          placeholder={
                            channel === 'email'
                              ? 'receiving@customer.com'
                              : channel === 'sms'
                                ? '+1 555 234 5678'
                                : 'https://erp.customer.com/webhooks/haulora'
                          }
                          className="haulora-input mt-1 text-xs"
                        />
                      </label>
                      <label className="text-xs font-medium text-ink">
                        Label / Contact Name <span className="font-normal text-muted">(optional)</span>
                        <input
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder={
                            channel === 'webhook' ? 'SAP TM / Customer ERP' : 'Warehouse Manager'
                          }
                          className="haulora-input mt-1 text-xs"
                        />
                      </label>
                    </div>

                    {channel === 'webhook' && (
                      <label className="block text-xs font-medium text-ink">
                        HMAC-SHA256 Signing Secret <span className="font-normal text-muted">(optional, encrypted)</span>
                        <input
                          type="password"
                          value={webhookSecret}
                          onChange={(e) => setWebhookSecret(e.target.value)}
                          placeholder="whsec_..."
                          className="haulora-input mt-1 text-xs"
                        />
                      </label>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-muted">Trigger on:</span>
                        {ALL_EVENTS.map((evt) => {
                          const active = events.includes(evt);
                          return (
                            <button
                              key={evt}
                              type="button"
                              onClick={() => toggleEvent(evt)}
                              className={cn(
                                'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize transition-colors',
                                active
                                  ? 'border-brand-500 bg-brand-600 text-white'
                                  : 'border-border bg-card text-muted hover:text-ink',
                              )}
                            >
                              {evt}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="submit"
                        disabled={createSubMutation.isPending}
                        className="haulora-btn-primary py-1.5 text-xs"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        {createSubMutation.isPending ? 'Saving...' : 'Add Subscriber'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Subscriptions list */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Configured Channels ({subscriptions.length})
                  </h3>
                  {subscriptions.length === 0 ? (
                    <p className="rounded-xl border border-border bg-subtle/40 p-3 text-xs text-muted">
                      No automated customer alerts configured yet. Add an email, SMS, or webhook above.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {subscriptions.map((sub) => (
                        <li
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge
                                label={sub.channel.toUpperCase()}
                                variant={
                                  sub.channel === 'webhook'
                                    ? 'brand'
                                    : sub.channel === 'sms'
                                      ? 'info'
                                      : 'success'
                                }
                                dot={false}
                              />
                              <span className="truncate text-xs font-semibold text-ink">
                                {sub.recipient}
                              </span>
                              {sub.hasWebhookSecret && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-medium text-lime-700 dark:text-lime-300"
                                  title="Signed with X-Haulora-Signature HMAC-SHA256"
                                >
                                  <Shield className="h-3 w-3" /> HMAC
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              {sub.recipientName && <span>{sub.recipientName} •</span>}
                              {sub.events.map((evt) => (
                                <span
                                  key={evt}
                                  className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink"
                                >
                                  {evt}
                                </span>
                              ))}
                            </div>
                          </div>

                          {canManage && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={testSubMutation.isPending}
                                onClick={() =>
                                  testSubMutation.mutate(sub.id, {
                                    onSuccess: (log) =>
                                      addToast({
                                        title:
                                          log.status === 'sent'
                                            ? 'Test alert delivered'
                                            : 'Test alert failed',
                                        description:
                                          log.responseBody || `${sub.channel.toUpperCase()} -> ${sub.recipient}`,
                                        variant: log.status === 'sent' ? 'success' : 'warning',
                                      }),
                                  })
                                }
                                className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-muted hover:border-brand-400 hover:text-brand-600"
                                title="Send test notification"
                              >
                                <Send className="mr-1 inline h-3 w-3" />
                                Test
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSubMutation.mutate({
                                    subscriptionId: sub.id,
                                    input: { enabled: !sub.enabled },
                                  })
                                }
                                className={cn(
                                  'rounded-lg border px-2 py-1 text-[11px] font-semibold',
                                  sub.enabled
                                    ? 'border-lime-300 bg-lime-50 text-lime-800 dark:border-lime-900 dark:bg-lime-950/40 dark:text-lime-300'
                                    : 'border-border bg-subtle text-muted',
                                )}
                              >
                                {sub.enabled ? 'On' : 'Paused'}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSubMutation.mutate(sub.id)}
                                aria-label={`Delete subscription for ${sub.recipient}`}
                                className="rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right: Delivery Audit Log */}
              <div className="space-y-2 lg:col-span-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Recent Delivery Audit Log ({logs.length})
                </h3>
                {logs.length === 0 ? (
                  <p className="rounded-xl border border-border bg-subtle/40 p-4 text-xs text-muted">
                    Notifications sent on pickup, delay, delivery, or test triggers will appear here with delivery status and HTTP response codes.
                  </p>
                ) : (
                  <ul className="max-h-80 space-y-2 overflow-y-auto pr-1 scrollbar-thin">
                    {logs.map((log) => (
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
                          {log.responseCode && (
                            <span className="font-mono text-[11px] text-muted">
                              HTTP {log.responseCode}
                            </span>
                          )}
                        </div>
                        <p className="truncate font-mono text-[11px] text-muted">{log.recipient}</p>
                        {log.responseBody && (
                          <p className="line-clamp-2 text-[11px] text-muted">{log.responseBody}</p>
                        )}
                        {log.createdAt && (
                          <p className="text-[10px] text-muted">
                            {formatDateTime(log.sentAt ?? log.createdAt)}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
