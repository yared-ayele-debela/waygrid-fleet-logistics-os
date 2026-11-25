import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Edit3,
  Mail,
  Phone,
  Route,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useDriverDetail,
  useResolveDriverViolation,
  useUpdateDriver,
} from '@/features/drivers/hooks';
import { useAllVehicles, useDepots } from '@/features/vehicles/hooks';
import {
  EmptyState,
  ErrorState,
  KpiCard,
  SkeletonCard,
  SkeletonChart,
  StatusBadge,
} from '@/components/shared';
import { DriverFormDrawer } from '@/features/drivers/DriverFormDrawer';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import {
  daysUntil,
  formatCurrency,
  formatDistance,
  formatPercent,
  formatShortDate,
} from '@/lib/format';

export function DriverDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const canWriteDrivers = useCan('drivers:write');
  const addToast = useUIStore((s) => s.addToast);

  const [editOpen, setEditOpen] = useState(false);

  const detailQuery = useDriverDetail(id);
  const depotsQuery = useDepots();
  const vehiclesQuery = useAllVehicles();
  const updateMutation = useUpdateDriver();
  const resolveMutation = useResolveDriverViolation(id);

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonChart heightClass="h-72" />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Driver Not Found"
        message={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : 'Unable to load driver profile.'
        }
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { driver, trips } = detailQuery.data;
  const licenseDays = daysUntil(driver.licenseExpiry);
  const licenseWarning = licenseDays <= 30;
  const weeklyDrivingTotal = driver.hosWeekly
    .reduce((sum, day) => sum + day.drivingHours, 0)
    .toFixed(1);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/drivers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-brand-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Drivers
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-base font-bold text-white shadow-pill">
              {driver.avatarInitials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-ink">{driver.name}</h1>
                <StatusBadge status={driver.availability} size="md" />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {driver.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  {driver.phone}
                </span>
                <span>{driver.depotName}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {driver.assignedVehicleId && driver.assignedVehiclePlate && (
            <button
              type="button"
              onClick={() => navigate(`/fleet/${driver.assignedVehicleId}`)}
              className="haulora-btn-secondary"
            >
              <Truck className="h-4 w-4 text-brand-600" />
              {driver.assignedVehiclePlate}
            </button>
          )}
          {canWriteDrivers && (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="haulora-btn-primary"
            >
              <Edit3 className="h-4 w-4" />
              Edit Driver
            </button>
          )}
        </div>
      </div>

      {/* License Expiry Alert Banner */}
      {licenseWarning && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-3.5 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
            <p className="font-medium">
              {licenseDays < 0
                ? `Commercial license ${driver.licenseNumber} expired ${Math.abs(licenseDays)} days ago. Dispatch is blocked until renewed.`
                : `Commercial license ${driver.licenseNumber} expires in ${licenseDays} days (${formatShortDate(driver.licenseExpiry)}).`}
            </p>
          </div>
          <StatusBadge
            label={licenseDays < 0 ? 'Expired' : 'Renewal Required'}
            variant={licenseDays < 0 ? 'danger' : 'warning'}
          />
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Safety & Eco Score"
          value={`${driver.performanceScore} / 100`}
          subtitle="Telematics & braking index"
          accent="lime"
          icon={<Award className="h-5 w-5" />}
        />
        <KpiCard
          title="On-Time Delivery"
          value={formatPercent(driver.onTimeRate)}
          subtitle="Rolling 90-day SLA"
          accent="brand"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          title="Completed Trips"
          value={driver.totalTrips}
          subtitle={`${formatDistance(driver.totalKm)} logged`}
          accent="brand"
          icon={<Route className="h-5 w-5" />}
        />
        <KpiCard
          title="7-Day Driving HOS"
          value={`${weeklyDrivingTotal} h`}
          subtitle="Weekly cap: 56h EU / 60h US"
          accent="lime"
        />
      </div>

      {/* HOS Chart + Violations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="haulora-card p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Hours of Service (HOS) — Rolling 7 Days
              </h2>
              <p className="text-xs text-muted">
                Daily driving hours vs. total on-duty hours against 11h regulatory cap
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-brand-600" />
                Driving
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-lime-400" />
                On Duty
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={driver.hosWeekly} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis unit="h" domain={[0, 14]} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={11}
                  stroke="#EF4444"
                  strokeDasharray="4 4"
                  label={{ value: '11h Cap', position: 'insideTopRight', fill: '#EF4444', fontSize: 11 }}
                />
                <Bar dataKey="drivingHours" name="Driving Hours" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                <Bar dataKey="onDutyHours" name="On-Duty Total" fill="#A3E635" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Violations Panel */}
        <div className="haulora-card p-5 lg:col-span-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-semibold text-ink">Safety &amp; HOS Violations</h2>
            </div>
            <StatusBadge
              label={`${driver.violations.filter((v) => !v.resolved).length} Open`}
              variant={driver.violations.some((v) => !v.resolved) ? 'warning' : 'success'}
            />
          </div>

          {driver.violations.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-lime-600" />}
              title="Spotless Safety Record"
              description="Zero HOS or telematics safety violations recorded for this driver."
              className="flex-1"
            />
          ) : (
            <ul className="space-y-3">
              {driver.violations.map((vio) => (
                <li
                  key={vio.id}
                  className="rounded-2xl border border-border bg-subtle/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">{vio.type}</span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={vio.severity} />
                      <StatusBadge
                        label={vio.resolved ? 'Resolved' : 'Open'}
                        variant={vio.resolved ? 'success' : 'danger'}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted">{vio.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-muted">{formatShortDate(vio.date)}</span>
                    {!vio.resolved && canWriteDrivers && (
                      <button
                        type="button"
                        disabled={resolveMutation.isPending}
                        onClick={() =>
                          resolveMutation.mutate(vio.id, {
                            onSuccess: () =>
                              addToast({
                                title: 'Violation resolved',
                                description: 'Safety coaching record marked complete.',
                                variant: 'success',
                              }),
                          })
                        }
                        className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Driver Trips History */}
      <div className="haulora-card overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold text-ink">Recent Trips ({trips.length})</h2>
          <p className="text-xs text-muted">Shipments executed or assigned to {driver.name}</p>
        </div>

        {trips.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No trips assigned yet"
              description="Dispatched shipments for this driver will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="px-4 py-3">Shipment</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Truck</th>
                  <th className="px-4 py-3">Departure</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Freight Value</th>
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
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {trip.vehiclePlate ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatShortDate(trip.scheduledDeparture)}
                    </td>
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

      <DriverFormDrawer
        open={editOpen}
        onClose={() => setEditOpen(false)}
        driver={driver}
        depots={depotsQuery.data ?? []}
        vehicles={vehiclesQuery.data ?? []}
        submitting={updateMutation.isPending}
        serverError={updateMutation.error}
        onSubmit={(values) =>
          updateMutation.mutate(
            { id, input: values },
            {
              onSuccess: (updated) => {
                setEditOpen(false);
                addToast({
                  title: 'Driver profile saved',
                  description: `${updated.name} updated.`,
                  variant: 'success',
                });
              },
            },
          )
        }
      />
    </div>
  );
}
