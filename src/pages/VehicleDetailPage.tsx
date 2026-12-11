import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Download,
  Edit3,
  Eye,
  FileText,
  Fuel,
  Gauge,
  MapPin,
  Route,
  Thermometer,
  Truck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { driversApi } from '@/api/driversApi';
import { vehiclesApi, type VehicleInput } from '@/api/vehicles';
import type { VehicleDocument } from '@/types';
import {
  useDepots,
  useUpdateVehicle,
  useUploadVehicleDocument,
  useVehicleDetail,
} from '@/features/vehicles/hooks';
import { useCan } from '@/hooks/useCan';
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
import { VehicleFormDrawer } from '@/features/fleet/VehicleFormDrawer';
import { useUIStore } from '@/stores/useUIStore';
import {
  daysUntil,
  formatCurrency,
  formatDistance,
  formatShortDate,
  formatWeight,
} from '@/lib/format';
import { cn } from '@/lib/cn';

type VehicleTab = 'overview' | 'documents' | 'trips' | 'maintenance' | 'fuel' | 'telemetry';

const TABS: Array<{ id: VehicleTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'documents', label: 'Documents' },
  { id: 'trips', label: 'Trips' },
  { id: 'maintenance', label: 'Maintenance History' },
  { id: 'fuel', label: 'Fuel' },
  { id: 'telemetry', label: 'Telemetry' },
];

const VEHICLE_DOC_CATEGORIES: VehicleDocument['category'][] = [
  'Registration',
  'Insurance',
  'Inspection',
  'Hazmat Permit',
  'Emission Cert',
];

function defaultDocExpiryDate(): string {
  return new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);
}

export function VehicleDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const canManageVehicles = useCan('vehicles.manage');
  const addToast = useUIStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<VehicleTab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [docCategory, setDocCategory] = useState<VehicleDocument['category']>('Inspection');
  const [docExpiresAt, setDocExpiresAt] = useState<string>(defaultDocExpiryDate);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  const detailQuery = useVehicleDetail(id);
  const depotsQuery = useDepots();

  const driversQuery = useQuery({
    queryKey: ['drivers'],
    queryFn: () => driversApi.listDrivers(),
  });

  const updateMutation = useUpdateVehicle();
  const uploadDocMutation = useUploadVehicleDocument(id);

  const handleSaveVehicle = (values: VehicleInput) => {
    updateMutation.mutate(
      { id, input: values },
      {
        onSuccess: (updated) => {
          setEditOpen(false);
          addToast({
            title: 'Vehicle updated',
            description: `${updated.plate} details saved.`,
            variant: 'success',
          });
        },
      },
    );
  };

  const handleAttachDocuments = async (files: UploadedFileItem[]) => {
    try {
      for (const item of files) {
        await uploadDocMutation.mutateAsync({
          name: item.name.replace(/\.[^.]+$/, ''),
          category: docCategory,
          fileName: item.name,
          uploadedAt: new Date().toISOString().slice(0, 10),
          expiresAt: docExpiresAt || defaultDocExpiryDate(),
          file: item.file,
        });
      }
      addToast({
        title: 'Documents uploaded',
        description: `${files.length} compliance file${files.length === 1 ? '' : 's'} saved to vehicle record.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Document upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload compliance document.',
        variant: 'error',
      });
    }
  };

  const handleDownloadVehicleDoc = async (
    doc: VehicleDocument,
    inline: boolean,
  ) => {
    setDownloadingDocId(doc.id);
    try {
      await vehiclesApi.downloadDocument(id, doc.id, doc.fileName || doc.name, {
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

  if (detailQuery.isLoading) {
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

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Vehicle Record Not Found"
        message={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Unable to load vehicle details.'
        }
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { vehicle, trips, maintenance, fuelLogs, telemetrySeries } = detailQuery.data;

  const expiringDocsCount = vehicle.documents.filter(
    (doc) => daysUntil(doc.expiresAt) <= 30,
  ).length;

  const totalMaintenanceCost = maintenance.reduce((s, m) => s + m.costUsd, 0);
  const totalFuelCost = fuelLogs.reduce((s, f) => s + f.totalCostUsd, 0);
  const avgConsumption =
    fuelLogs.length > 0
      ? (fuelLogs.reduce((s, f) => s + f.litersPer100Km, 0) / fuelLogs.length).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/fleet"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-brand-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Fleet
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">{vehicle.plate}</h1>
            <StatusBadge status={vehicle.status} size="md" />
            <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-muted border border-border">
              {vehicle.region} • {vehicle.type}
            </span>
          </div>
          <p className="text-sm text-muted">
            {vehicle.year} {vehicle.make} {vehicle.model} • VIN: <span className="font-mono">{vehicle.vin}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canManageVehicles && (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="haulora-btn-primary"
            >
              <Edit3 className="h-4 w-4" />
              Edit Vehicle
            </button>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Vehicle detail sections"
        className="scrollbar-thin flex items-center gap-1 overflow-x-auto rounded-full bg-subtle p-1 w-fit max-w-full"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'haulora-pill text-xs whitespace-nowrap px-4 py-1.5',
              activeTab === tab.id ? 'haulora-pill-active' : 'haulora-pill-idle',
            )}
          >
            {tab.label}
            {tab.id === 'documents' && expiringDocsCount > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {expiringDocsCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Odometer"
              value={formatDistance(vehicle.odometerKm)}
              subtitle={`Next service: ${formatDistance(vehicle.nextServiceKm)}`}
              accent="brand"
              icon={<Gauge className="h-5 w-5" />}
            />
            <KpiCard
              title="Payload Capacity"
              value={formatWeight(vehicle.capacityKg)}
              subtitle={`${vehicle.volumeM3} m³ cargo bay`}
              accent="lime"
              icon={<Truck className="h-5 w-5" />}
            />
            <KpiCard
              title="Logged Trips"
              value={trips.length}
              subtitle="Historical & active shipments"
              accent="brand"
              icon={<Route className="h-5 w-5" />}
            />
            <KpiCard
              title="Fuel Level"
              value={`${vehicle.telemetry.fuelLevelPct}%`}
              subtitle={`Powertrain: ${vehicle.fuelType}`}
              accent={vehicle.telemetry.fuelLevelPct < 25 ? 'rose' : 'lime'}
              icon={<Fuel className="h-5 w-5" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="haulora-card p-5 lg:col-span-2">
              <h2 className="text-base font-semibold text-ink">Vehicle Specifications</h2>
              <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 text-sm">
                {[
                  ['Make & Model', `${vehicle.make} ${vehicle.model}`],
                  ['Model Year', String(vehicle.year)],
                  ['Vehicle Class', vehicle.type],
                  ['Fuel / Drive', vehicle.fuelType],
                  ['Home Depot', vehicle.depotName],
                  ['Next Service Date', formatShortDate(vehicle.nextServiceDate)],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl bg-subtle/60 p-3">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="mt-1 font-semibold text-ink">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="haulora-card p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Assigned Driver</h2>
                {vehicle.driverId && vehicle.driverName ? (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-subtle/50 p-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                      {vehicle.driverName
                        .split(' ')
                        .map((p) => p[0])
                        .join('')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {vehicle.driverName}
                      </p>
                      <p className="text-xs text-muted">Primary Assigned Operator</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-muted">No driver currently assigned.</p>
                )}
              </div>

              {vehicle.driverId && (
                <button
                  type="button"
                  onClick={() => navigate(`/drivers/${vehicle.driverId}`)}
                  className="haulora-btn-secondary mt-4 w-full"
                >
                  <UserCheck className="h-4 w-4 text-brand-600" />
                  Inspect Driver Profile
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="haulora-card p-5 lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Compliance Documents</h2>
                <p className="text-xs text-muted">
                  Automated expiry warnings trigger 30 days ahead of expiration.
                </p>
              </div>
              {expiringDocsCount > 0 && (
                <StatusBadge label={`${expiringDocsCount} Attention Needed`} variant="danger" />
              )}
            </div>

            {vehicle.documents.length === 0 ? (
              <EmptyState title="No documents uploaded" description="Upload registration, insurance, or inspection PDFs." />
            ) : (
              <div className="divide-y divide-border">
                {vehicle.documents.map((doc) => {
                  const days = daysUntil(doc.expiresAt);
                  const expired = days < 0;
                  const expiringSoon = !expired && days <= 30;
                  return (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            expired
                              ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300'
                              : expiringSoon
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
                          )}
                        >
                          {expired || expiringSoon ? (
                            <AlertTriangle className="h-5 w-5" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{doc.name}</p>
                          <p className="text-xs text-muted">
                            {doc.category} • {doc.fileName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="text-right text-xs">
                          <p className="font-medium text-ink">
                            Expires {formatShortDate(doc.expiresAt)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {expired
                              ? `${Math.abs(days)}d overdue`
                              : `${days}d remaining`}
                          </p>
                        </div>
                        <StatusBadge
                          label={expired ? 'Expired' : expiringSoon ? 'Expiring Soon' : 'Valid'}
                          variant={expired ? 'danger' : expiringSoon ? 'warning' : 'success'}
                        />
                        {(doc.hasFile || doc.fileUrl || doc.downloadUrl) && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={downloadingDocId === doc.id}
                              onClick={() => void handleDownloadVehicleDoc(doc, true)}
                              title={`Preview ${doc.name}`}
                              aria-label={`Preview ${doc.name}`}
                              className="rounded-lg border border-border p-1.5 text-muted transition-colors hover:border-brand-400 hover:text-brand-600 disabled:opacity-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={downloadingDocId === doc.id}
                              onClick={() => void handleDownloadVehicleDoc(doc, false)}
                              title={`Download ${doc.name}`}
                              aria-label={`Download ${doc.name}`}
                              className="rounded-lg border border-border p-1.5 text-muted transition-colors hover:border-brand-400 hover:text-brand-600 disabled:opacity-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="haulora-card p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Attach New Document</h2>
              <p className="mt-1 text-xs text-muted">
                Add renewed insurance policies, DOT certificates, or hazmat permits.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <label className="block text-xs font-medium text-ink">
                Document Category
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as VehicleDocument['category'])}
                  disabled={!canManageVehicles || uploadDocMutation.isPending}
                  className="haulora-input mt-1 text-xs"
                >
                  {VEHICLE_DOC_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-ink">
                Expiration Date
                <input
                  type="date"
                  value={docExpiresAt}
                  onChange={(e) => setDocExpiresAt(e.target.value)}
                  disabled={!canManageVehicles || uploadDocMutation.isPending}
                  className="haulora-input mt-1 text-xs"
                />
              </label>
            </div>
            <FileUpload
              files={[]}
              accept=".pdf,.png,.jpg,.jpeg"
              helperText="PDF, PNG, or JPG up to 10 MB"
              disabled={!canManageVehicles || uploadDocMutation.isPending}
              onAddFiles={(files) => void handleAttachDocuments(files)}
              label={uploadDocMutation.isPending ? 'Uploading document...' : 'Upload compliance file'}
            />
          </div>
        </div>
      )}

      {/* TAB 3: TRIPS */}
      {activeTab === 'trips' && (
        <div className="haulora-card overflow-hidden">
          {trips.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No assigned trips"
                description="This vehicle has no recorded shipments yet."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Weight</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {trips.map((trip) => (
                    <tr
                      key={trip.id}
                      onClick={() => navigate(`/transportations/${trip.id}`)}
                      className="cursor-pointer transition-colors hover:bg-brand-50/40 dark:hover:bg-brand-950/30"
                    >
                      <td className="px-4 py-3 font-bold text-brand-700 dark:text-brand-300">
                        {trip.reference}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">
                        {trip.origin.city} → {trip.destination.city}
                        <span className="ml-2 text-muted">({formatDistance(trip.distanceKm)})</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">{trip.customer}</td>
                      <td className="px-4 py-3 text-xs text-ink">{formatWeight(trip.weightKg)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={trip.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">
                        {formatCurrency(trip.revenueUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MAINTENANCE */}
      {activeTab === 'maintenance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              title="Work Orders"
              value={maintenance.length}
              accent="brand"
              icon={<Wrench className="h-5 w-5" />}
            />
            <KpiCard
              title="Total Spend"
              value={formatCurrency(totalMaintenanceCost)}
              accent="amber"
            />
            <KpiCard
              title="Next Scheduled PM"
              value={formatShortDate(vehicle.nextServiceDate)}
              subtitle={`At ${formatDistance(vehicle.nextServiceKm)}`}
              accent="lime"
            />
          </div>

          <div className="haulora-card p-5">
            {maintenance.length === 0 ? (
              <EmptyState
                title="No maintenance orders"
                description="This unit has a clean service history with zero open work orders."
              />
            ) : (
              <div className="divide-y divide-border">
                {maintenance.map((wo) => (
                  <div
                    key={wo.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand-600">
                          {wo.code}
                        </span>
                        <p className="text-sm font-semibold text-ink">{wo.title}</p>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {wo.category} • {wo.vendor} • Scheduled {formatShortDate(wo.scheduledDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={wo.priority} />
                      <StatusBadge status={wo.status} />
                      <span className="text-sm font-bold text-ink">
                        {formatCurrency(wo.costUsd)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FUEL */}
      {activeTab === 'fuel' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              title="Logged Fuel Spend"
              value={formatCurrency(totalFuelCost)}
              accent="amber"
              icon={<Fuel className="h-5 w-5" />}
            />
            <KpiCard
              title="Avg Consumption"
              value={`${avgConsumption} L/100km`}
              accent="brand"
            />
            <KpiCard
              title="Anomaly Flags"
              value={fuelLogs.filter((f) => f.anomaly).length}
              accent={fuelLogs.some((f) => f.anomaly) ? 'rose' : 'lime'}
            />
          </div>

          <div className="haulora-card overflow-hidden">
            {fuelLogs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No fuel refills recorded"
                  description="Fuel card transactions for this vehicle will appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Station</th>
                      <th className="px-4 py-3">Volume</th>
                      <th className="px-4 py-3">Efficiency</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {fuelLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 text-xs font-medium text-ink">
                          {formatShortDate(log.date)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink">
                          {log.station} <span className="text-muted">({log.city})</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink">{log.liters} L</td>
                        <td className="px-4 py-3 text-xs font-semibold text-ink">
                          {log.litersPer100Km} L/100km
                        </td>
                        <td className="px-4 py-3">
                          {log.anomaly ? (
                            <StatusBadge label="Anomaly" variant="danger" />
                          ) : (
                            <StatusBadge label="Normal" variant="success" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-ink">
                          {formatCurrency(log.totalCostUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: TELEMETRY */}
      {activeTab === 'telemetry' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <KpiCard
              title="Live Speed"
              value={`${vehicle.telemetry.speedKmh} km/h`}
              accent="brand"
              icon={<Gauge className="h-5 w-5" />}
            />
            <KpiCard
              title="Fuel / SoC"
              value={`${vehicle.telemetry.fuelLevelPct}%`}
              accent="lime"
              icon={<Fuel className="h-5 w-5" />}
            />
            <KpiCard
              title="Engine Temp"
              value={`${vehicle.telemetry.engineTempC}°C`}
              accent={vehicle.telemetry.engineTempC > 95 ? 'rose' : 'brand'}
              icon={<Thermometer className="h-5 w-5" />}
            />
            <KpiCard
              title="Battery"
              value={`${vehicle.telemetry.batteryVolts} V`}
              accent="lime"
              icon={<BatteryCharging className="h-5 w-5" />}
            />
            <KpiCard
              title="Tire Pressure"
              value={`${vehicle.telemetry.tirePressurePsi} PSI`}
              accent="neutral"
              icon={<MapPin className="h-5 w-5" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="haulora-card p-5">
              <h2 className="mb-3 text-base font-semibold text-ink">Live GPS Position</h2>
              <MapView
                markers={[
                  {
                    id: vehicle.id,
                    lat: vehicle.telemetry.lat,
                    lng: vehicle.telemetry.lng,
                    label: vehicle.plate,
                    sublabel: `${vehicle.make} ${vehicle.model}`,
                    status: vehicle.status,
                    speedKmh: vehicle.telemetry.speedKmh,
                    selected: true,
                  },
                ]}
                center={[vehicle.telemetry.lat, vehicle.telemetry.lng]}
                zoom={9}
                heightClass="h-72"
              />
            </div>

            <div className="haulora-card p-5">
              <h2 className="mb-3 text-base font-semibold text-ink">
                Speed &amp; Engine Temp (Today)
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={telemetrySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid rgba(148,163,184,0.25)',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="speedKmh"
                      name="Speed (km/h)"
                      stroke="#7C3AED"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="engineTempC"
                      name="Engine Temp (°C)"
                      stroke="#84CC16"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      <VehicleFormDrawer
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          updateMutation.reset();
        }}
        vehicle={vehicle}
        depots={depotsQuery.data ?? []}
        drivers={driversQuery.data ?? []}
        submitting={updateMutation.isPending}
        serverError={updateMutation.error}
        onSubmit={handleSaveVehicle}
      />
    </div>
  );
}
