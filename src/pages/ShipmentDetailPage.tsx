import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  MapPin,
  Package,
  Snowflake,
  Truck,
} from 'lucide-react';
import {
  useAddShipmentDocument,
  useShipmentDetail,
  useSignShipmentPod,
  useUpdateShipmentStatus,
} from '@/features/shipments/hooks';
import {
  EmptyState,
  ErrorState,
  FileUpload,
  KpiCard,
  MapView,
  SkeletonCard,
  SkeletonChart,
  StatusBadge,
  type UploadedFileItem,
} from '@/components/shared';
import type { ShipmentStatus } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import {
  formatCurrency,
  formatDateTime,
  formatDistance,
  formatWeight,
} from '@/lib/format';

const NEXT_STATUS_OPTIONS: ShipmentStatus[] = [
  'queued',
  'scheduled',
  'loading',
  'in_transit',
  'delivered',
  'delayed',
];

export function ShipmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const canWriteShipments = useCan('transportations:write');
  const addToast = useUIStore((s) => s.addToast);

  const [signerName, setSignerName] = useState('Warehouse Dock Supervisor');

  const query = useShipmentDetail(id);
  const statusMutation = useUpdateShipmentStatus(id);
  const podMutation = useSignShipmentPod(id);
  const docMutation = useAddShipmentDocument(id);

  const handleUploadDocuments = async (files: UploadedFileItem[]) => {
    for (const f of files) {
      await docMutation.mutateAsync({
        name: f.name,
        type: 'Customs',
        uploadedAt: new Date().toISOString(),
        sizeKb: f.sizeKb,
      });
    }
    addToast({
      title: 'Document uploaded',
      description: 'Attached to shipment manifest.',
      variant: 'success',
    });
  };

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonChart heightClass="h-80" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Shipment Not Found"
        message={
          query.error instanceof Error ? query.error.message : 'Unable to load shipment.'
        }
        onRetry={() => query.refetch()}
      />
    );
  }

  const shipment = query.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/transportations"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-brand-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Transportations
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Shipment {shipment.reference}
            </h1>
            <StatusBadge status={shipment.status} size="md" />
          </div>
          <p className="text-sm text-muted">
            {shipment.customer} • {shipment.origin.city}, {shipment.origin.country} →{' '}
            {shipment.destination.city}, {shipment.destination.country}
          </p>
        </div>

        {canWriteShipments && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="shipment-status-select" className="text-xs font-medium text-muted">
              Update Status:
            </label>
            <select
              id="shipment-status-select"
              value={shipment.status}
              disabled={statusMutation.isPending}
              onChange={(e) =>
                statusMutation.mutate(
                  { status: e.target.value as ShipmentStatus },
                  {
                    onSuccess: (updated) =>
                      addToast({
                        title: `Shipment ${updated.reference} updated`,
                        description: `Status moved to ${updated.status.replace('_', ' ')}.`,
                        variant: 'success',
                      }),
                  },
                )
              }
              className="haulora-input w-auto rounded-full py-1.5 text-xs font-semibold"
            >
              {NEXT_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ').toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Distance"
          value={formatDistance(shipment.distanceKm)}
          subtitle={`Progress: ${shipment.progressPct}%`}
          accent="brand"
          icon={<MapPin className="h-5 w-5" />}
        />
        <KpiCard
          title="Cargo Weight"
          value={formatWeight(shipment.weightKg)}
          subtitle={`${shipment.freightUnits.length} freight units`}
          accent="lime"
          icon={<Package className="h-5 w-5" />}
        />
        <KpiCard
          title="Assigned Truck"
          value={shipment.vehiclePlate ?? 'Unassigned'}
          subtitle={shipment.driverName ?? 'Pending dispatch'}
          accent="brand"
          icon={<Truck className="h-5 w-5" />}
          onClick={
            shipment.vehicleId ? () => navigate(`/fleet/${shipment.vehicleId}`) : undefined
          }
        />
        <KpiCard
          title="Freight Value"
          value={formatCurrency(shipment.revenueUsd)}
          subtitle={`ETA ${formatDateTime(shipment.estimatedArrival)}`}
          accent="lime"
          icon={<Clock className="h-5 w-5" />}
        />
      </div>

      {/* Corridor Map + Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="haulora-card p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Corridor Route Map</h2>
            <span className="text-xs font-medium text-muted">
              {shipment.origin.address} → {shipment.destination.address}
            </span>
          </div>
          <MapView
            markers={[
              {
                id: 'origin',
                lat: shipment.origin.lat,
                lng: shipment.origin.lng,
                label: `Origin: ${shipment.origin.city}`,
                sublabel: shipment.origin.address,
                status: 'loading',
              },
              {
                id: 'dest',
                lat: shipment.destination.lat,
                lng: shipment.destination.lng,
                label: `Destination: ${shipment.destination.city}`,
                sublabel: shipment.destination.address,
                status: shipment.status === 'delivered' ? 'delivered' : 'in_transit',
              },
            ]}
            routes={[
              {
                id: 'corridor',
                positions: [
                  [shipment.origin.lat, shipment.origin.lng],
                  [shipment.destination.lat, shipment.destination.lng],
                ],
                color: shipment.status === 'delayed' ? '#EF4444' : '#7C3AED',
              },
            ]}
            heightClass="h-80"
          />
        </div>

        {/* Chronological Timeline */}
        <div className="haulora-card p-5 lg:col-span-5">
          <h2 className="mb-4 text-base font-semibold text-ink">Shipment Timeline</h2>
          <ol className="relative space-y-5 border-l-2 border-border ml-3 pl-5">
            {shipment.timeline.map((evt, idx) => {
              const isLatest = idx === shipment.timeline.length - 1;
              return (
                <li key={evt.id} className="relative">
                  <span
                    className={
                      isLatest
                        ? 'absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-600 ring-4 ring-brand-100 dark:border-slate-900 dark:ring-brand-950'
                        : 'absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-lime-500'
                    }
                  />
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={evt.status} />
                    <span className="text-[11px] text-muted">
                      {formatDateTime(evt.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-ink">{evt.location}</p>
                  <p className="mt-0.5 text-xs text-muted">{evt.note}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Freight Units + POD + Documents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Freight Units */}
        <div className="haulora-card p-5 lg:col-span-5">
          <h2 className="mb-3 text-base font-semibold text-ink">
            Freight Units Manifest ({shipment.freightUnits.length})
          </h2>
          {shipment.freightUnits.length === 0 ? (
            <EmptyState title="No freight units" description="No cargo items linked." />
          ) : (
            <ul className="space-y-2.5">
              {shipment.freightUnits.map((unit) => (
                <li
                  key={unit.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-subtle/40 p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: unit.color }}
                    >
                      {unit.temperatureControlled ? (
                        <Snowflake className="h-4 w-4" />
                      ) : (
                        <Package className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {unit.code} • {unit.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        {unit.category} • {unit.dimensionsCm} cm • {unit.volumeM3} m³
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-ink">{formatWeight(unit.weightKg)}</p>
                    <StatusBadge status={unit.priority} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Proof of Delivery */}
        <div className="haulora-card p-5 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-lime-600" />
              <h2 className="text-base font-semibold text-ink">Proof of Delivery</h2>
            </div>

            {shipment.podSignedBy ? (
              <div className="mt-4 rounded-2xl border border-lime-300 bg-lime-50/70 p-4 dark:border-lime-900 dark:bg-lime-950/30 space-y-2">
                <div className="flex items-center gap-2 text-lime-800 dark:text-lime-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Verified e-POD
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">{shipment.podSignedBy}</p>
                {shipment.podSignedAt && (
                  <p className="text-xs text-muted">
                    Signed {formatDateTime(shipment.podSignedAt)}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-muted">
                  Awaiting consignee signature upon dock delivery at {shipment.destination.city}.
                </p>
                {canWriteShipments && (
                  <>
                    <label className="block text-xs font-medium text-ink">
                      Recipient Name
                      <input
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        className="haulora-input mt-1"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={podMutation.isPending || !signerName.trim()}
                      onClick={() =>
                        podMutation.mutate(signerName.trim(), {
                          onSuccess: (updated) =>
                            addToast({
                              title: 'Proof of Delivery Recorded',
                              description: `${updated.reference} marked delivered & signed by ${updated.podSignedBy}.`,
                              variant: 'success',
                            }),
                        })
                      }
                      className="haulora-btn-lime w-full"
                    >
                      {podMutation.isPending ? 'Recording...' : 'Capture Digital POD'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-border pt-3 text-xs text-muted">
            <strong className="text-ink">Notes:</strong> {shipment.notes || 'None'}
          </div>
        </div>

        {/* Documents */}
        <div className="haulora-card p-5 lg:col-span-4 space-y-4">
          <h2 className="text-base font-semibold text-ink">
            Shipment Documents ({shipment.documents.length})
          </h2>
          <ul className="space-y-2">
            {shipment.documents.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-subtle/40 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-brand-600" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{doc.name}</p>
                    <p className="text-[11px] text-muted">
                      {doc.type} • {doc.sizeKb} KB
                    </p>
                  </div>
                </div>
                <StatusBadge label={doc.type} variant="neutral" dot={false} />
              </li>
            ))}
          </ul>

          {canWriteShipments && (
            <FileUpload
              files={[]}
              onAddFiles={(files) => void handleUploadDocuments(files)}
              label="Attach BOL / Customs PDF"
            />
          )}
        </div>
      </div>
    </div>
  );
}
