import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  MapPin,
  Package,
  Snowflake,
  Truck,
  X,
} from 'lucide-react';
import { shipmentsApi } from '@/api/shipments';
import { CustomerTrackingPortalCard } from '@/features/shipments/CustomerTrackingPortalCard';
import { useShipmentTrackingPortal } from '@/features/tracking/publicPortalHooks';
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
  SignaturePad,
  SkeletonCard,
  SkeletonChart,
  StatusBadge,
  type UploadedFileItem,
} from '@/components/shared';
import type { ShipmentDocument, ShipmentStatus } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import {
  formatCurrency,
  formatDateTime,
  formatDistance,
  formatWeight,
} from '@/lib/format';
import { REVERB_ENABLED, useShipmentRealtime } from '@/lib/realtime';

const NEXT_STATUS_OPTIONS: ShipmentStatus[] = [
  'queued',
  'scheduled',
  'loading',
  'in_transit',
  'delivered',
  'delayed',
];

const SHIPMENT_DOC_TYPES: ShipmentDocument['type'][] = [
  'BOL',
  'Customs',
  'Invoice',
  'Packing List',
  'POD',
];

export function ShipmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const canWriteShipments = useCan('transportations:write');
  const addToast = useUIStore((s) => s.addToast);

  const [signerName, setSignerName] = useState('Warehouse Dock Supervisor');
  const [podNotes, setPodNotes] = useState('');
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [docType, setDocType] = useState<ShipmentDocument['type']>('BOL');
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const query = useShipmentDetail(id);
  const realtimeStatus = useShipmentRealtime(query.data?.publicId ?? id, id);
  const portalQuery = useShipmentTrackingPortal(id);
  const statusMutation = useUpdateShipmentStatus(id);
  const podMutation = useSignShipmentPod(id);
  const docMutation = useAddShipmentDocument(id);

  const handlePhotoSelect = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      addToast({
        title: 'Photo too large',
        description: 'Delivery photo must be 10 MB or smaller.',
        variant: 'warning',
      });
      return;
    }
    setPhotoFile(file);
  };

  const handleCapturePod = () => {
    if (!signerName.trim()) return;
    podMutation.mutate(
      {
        signedBy: signerName.trim(),
        signatureFile,
        photoFile,
        notes: podNotes.trim() || undefined,
      },
      {
        onSuccess: (updated) => {
          setSignatureFile(null);
          setPhotoFile(null);
          setPodNotes('');
          addToast({
            title: 'Proof of Delivery Recorded',
            description: `${updated.reference} marked delivered & signed by ${updated.podSignedBy}.`,
            variant: 'success',
          });
        },
        onError: (err) => {
          addToast({
            title: 'Failed to record POD',
            description: err instanceof Error ? err.message : 'Unable to submit proof of delivery.',
            variant: 'error',
          });
        },
      },
    );
  };

  const handleUploadDocuments = async (files: UploadedFileItem[]) => {
    try {
      for (const f of files) {
        await docMutation.mutateAsync({
          name: f.name,
          type: docType,
          uploadedAt: new Date().toISOString(),
          sizeKb: f.sizeKb,
          file: f.file,
        });
      }
      addToast({
        title: 'Document uploaded',
        description: `${files.length} file${files.length === 1 ? '' : 's'} attached to shipment manifest.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Document upload failed',
        description: err instanceof Error ? err.message : 'Unable to attach shipment document.',
        variant: 'error',
      });
    }
  };

  const handleDownloadShipmentDoc = async (
    doc: ShipmentDocument,
    inline: boolean,
  ) => {
    setDownloadingDocId(doc.id);
    try {
      await shipmentsApi.downloadDocument(id, doc.id, doc.name, {
        inline,
        fallbackUrl: doc.fileUrl,
      });
    } catch (err) {
      addToast({
        title: inline ? 'Preview unavailable' : 'Download failed',
        description:
          err instanceof Error
            ? err.message
            : 'Document file is not stored on the server yet.',
        variant: 'warning',
      });
    } finally {
      setDownloadingDocId(null);
    }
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
            {REVERB_ENABLED && realtimeStatus === 'connected' && (
              <StatusBadge label="Live" variant="success" size="sm" />
            )}
          </div>
          <p className="text-sm text-muted">
            {shipment.customer} • {shipment.origin.city}, {shipment.origin.country} →{' '}
            {shipment.destination.city}, {shipment.destination.country}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {portalQuery.data?.trackingLink?.isAccessible && (
            <a
              href={`/track/${portalQuery.data.trackingLink.token}`}
              target="_blank"
              rel="noopener noreferrer"
              className="haulora-btn-secondary px-3 py-1.5 text-xs"
            >
              <Globe className="h-3.5 w-3.5 text-brand-600" />
              Customer Portal
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {canWriteShipments && (
            <>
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
            </>
          )}
        </div>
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

      {/* Public Customer Tracking Portal, Stops & Automated Notifications */}
      <CustomerTrackingPortalCard shipmentId={id} canManage={canWriteShipments} />

      {/* Freight Units + POD + Documents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Freight Units */}
        <div className="haulora-card p-5 lg:col-span-4">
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
        <div className="haulora-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-lime-600" />
              <h2 className="text-base font-semibold text-ink">Proof of Delivery</h2>
            </div>

            {shipment.podSignedBy ? (
              <div className="mt-4 rounded-2xl border border-lime-300 bg-lime-50/70 p-4 dark:border-lime-900 dark:bg-lime-950/30 space-y-3">
                <div className="flex items-center gap-2 text-lime-800 dark:text-lime-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Verified e-POD
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">{shipment.podSignedBy}</p>
                  {shipment.podSignedAt && (
                    <p className="text-xs text-muted">
                      Signed {formatDateTime(shipment.podSignedAt)}
                    </p>
                  )}
                  {shipment.podNotes && (
                    <p className="mt-1 text-xs text-muted">{shipment.podNotes}</p>
                  )}
                </div>

                {shipment.podSignatureUrl && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-muted">Captured Signature</p>
                    <a
                      href={shipment.podSignatureUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-border bg-white p-2 transition-opacity hover:opacity-90"
                    >
                      <img
                        src={shipment.podSignatureUrl}
                        alt={`Signature by ${shipment.podSignedBy}`}
                        className="max-h-24 w-full object-contain"
                      />
                    </a>
                  </div>
                )}

                {shipment.podPhotoUrl && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-muted">Delivery Photo</p>
                      <a
                        href={shipment.podPhotoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        View full
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <a
                      href={shipment.podPhotoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-border bg-subtle"
                    >
                      <img
                        src={shipment.podPhotoUrl}
                        alt={`Delivery photo for ${shipment.reference}`}
                        className="max-h-36 w-full object-cover"
                      />
                    </a>
                  </div>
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
                        disabled={podMutation.isPending}
                        className="haulora-input mt-1"
                      />
                    </label>

                    <SignaturePad
                      onChange={setSignatureFile}
                      disabled={podMutation.isPending}
                    />

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-ink">
                        Delivery Photo <span className="text-muted font-normal">(optional)</span>
                      </span>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/png,image/jpeg"
                        disabled={podMutation.isPending}
                        onChange={(e) => {
                          handlePhotoSelect(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="sr-only"
                        aria-label="Upload delivery photo"
                      />

                      {photoPreviewUrl && photoFile ? (
                        <div className="relative overflow-hidden rounded-xl border border-border bg-subtle">
                          <img
                            src={photoPreviewUrl}
                            alt="Selected delivery proof"
                            className="max-h-32 w-full object-cover"
                          />
                          <div className="flex items-center justify-between bg-card/95 px-2.5 py-1.5 text-[11px]">
                            <span className="truncate font-medium text-ink">{photoFile.name}</span>
                            <button
                              type="button"
                              onClick={() => setPhotoFile(null)}
                              aria-label="Remove delivery photo"
                              className="rounded p-0.5 text-muted hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={podMutation.isPending}
                          onClick={() => photoInputRef.current?.click()}
                          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-subtle/50 px-3 py-2.5 text-xs font-semibold text-muted transition-colors hover:border-brand-400 hover:text-brand-600"
                        >
                          <Camera className="h-4 w-4" />
                          Attach Delivery Photo (JPG / PNG)
                        </button>
                      )}
                    </div>

                    <label className="block text-xs font-medium text-ink">
                      Delivery Notes <span className="text-muted font-normal">(optional)</span>
                      <input
                        value={podNotes}
                        onChange={(e) => setPodNotes(e.target.value)}
                        placeholder="Dock bay, seal condition, remarks..."
                        disabled={podMutation.isPending}
                        className="haulora-input mt-1"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={podMutation.isPending || !signerName.trim()}
                      onClick={handleCapturePod}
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
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge label={doc.type} variant="neutral" dot={false} />
                  {(doc.hasFile || doc.downloadUrl) && (
                    <>
                      <button
                        type="button"
                        disabled={downloadingDocId === doc.id}
                        onClick={() => void handleDownloadShipmentDoc(doc, true)}
                        title={`Preview ${doc.name}`}
                        aria-label={`Preview ${doc.name}`}
                        className="rounded-lg border border-border p-1 text-muted transition-colors hover:border-brand-400 hover:text-brand-600 disabled:opacity-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={downloadingDocId === doc.id}
                        onClick={() => void handleDownloadShipmentDoc(doc, false)}
                        title={`Download ${doc.name}`}
                        aria-label={`Download ${doc.name}`}
                        className="rounded-lg border border-border p-1 text-muted transition-colors hover:border-brand-400 hover:text-brand-600 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {canWriteShipments && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-ink">
                Document Type
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as ShipmentDocument['type'])}
                  disabled={docMutation.isPending}
                  className="haulora-input mt-1 text-xs"
                >
                  {SHIPMENT_DOC_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <FileUpload
                files={[]}
                disabled={docMutation.isPending}
                onAddFiles={(files) => void handleUploadDocuments(files)}
                label={docMutation.isPending ? 'Uploading file...' : 'Attach BOL / Customs PDF'}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
