import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Send,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  useAssignDispatchJob,
  useDispatchBoard,
  useMoveDispatchJob,
  useResendDispatchToDriver,
} from '@/features/dispatch/hooks';
import { useAllVehicles } from '@/features/vehicles/hooks';
import { useDrivers } from '@/features/drivers/hooks';
import {
  ErrorState,
  KanbanBoard,
  SkeletonCard,
  StatusBadge,
  type KanbanColumnConfig,
} from '@/components/shared';
import { AssignDispatchModal } from '@/features/dispatch/AssignDispatchModal';
import type { DispatchJob, DispatchStatus } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime, formatWeight } from '@/lib/format';

const COLUMNS: KanbanColumnConfig<DispatchStatus>[] = [
  { id: 'unassigned', title: 'Unassigned', accentColor: '#94A3B8' },
  { id: 'assigned', title: 'Assigned', accentColor: '#0EA5E9' },
  { id: 'en_route', title: 'En Route', accentColor: '#7C3AED' },
  { id: 'completed', title: 'Completed', accentColor: '#84CC16' },
];

export function DispatchPage() {
  const canAssignDispatch = useCan('dispatch.manage');
  const addToast = useUIStore((s) => s.addToast);

  const [assigningJob, setAssigningJob] = useState<DispatchJob | null>(null);
  const [onlyConflicts, setOnlyConflicts] = useState(false);

  const jobsQuery = useDispatchBoard();
  const vehiclesQuery = useAllVehicles();
  const driversQuery = useDrivers();

  const moveMutation = useMoveDispatchJob();
  const assignMutation = useAssignDispatchJob();
  const resendMutation = useResendDispatchToDriver();

  const jobs = jobsQuery.data ?? [];
  const conflictCount = useMemo(
    () => jobs.filter((j) => Boolean(j.conflictReason)).length,
    [jobs],
  );

  const visibleJobs = useMemo(
    () => (onlyConflicts ? jobs.filter((j) => Boolean(j.conflictReason)) : jobs),
    [jobs, onlyConflicts],
  );

  if (jobsQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} className="h-96" />
        ))}
      </div>
    );
  }

  if (jobsQuery.isError) {
    return (
      <ErrorState
        title="Dispatch Board Unavailable"
        message={
          jobsQuery.error instanceof Error
            ? jobsQuery.error.message
            : 'Failed to load dispatch queue.'
        }
        onRetry={() => jobsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Dispatch Board</h1>
          <p className="mt-1 text-sm text-muted">
            Drag loads across columns, assign trucks &amp; drivers, and resolve scheduling conflicts in real time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {conflictCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyConflicts((v) => !v)}
              className={
                onlyConflicts
                  ? 'haulora-btn-danger py-2 text-xs'
                  : 'inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
              }
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {conflictCount} Conflict{conflictCount > 1 ? 's' : ''} Detected
            </button>
          )}
        </div>
      </div>

      <KanbanBoard
        columns={COLUMNS}
        items={visibleJobs}
        getItemId={(j) => j.id}
        getItemColumn={(j) => j.status}
        canDrag={canAssignDispatch}
        onMoveItem={(jobId, targetColumn) =>
          moveMutation.mutate(
            { id: jobId, status: targetColumn },
            {
              onSuccess: (updated) =>
                addToast({
                  title: `${updated.reference} moved to ${updated.status.replace('_', ' ')}`,
                  variant: 'info',
                }),
              onError: (err) =>
                addToast({
                  title: 'Move reverted',
                  description: err instanceof Error ? err.message : 'Unable to move dispatch card.',
                  variant: 'error',
                }),
            },
          )
        }
        renderCard={(job) => (
          <div className="haulora-card p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-700 dark:text-brand-300">
                  {job.reference}
                </p>
                <p className="truncate text-xs font-semibold text-ink">{job.customer}</p>
              </div>
              <StatusBadge status={job.priority} />
            </div>

            <div className="rounded-xl bg-subtle/70 px-3 py-2 text-xs">
              <p className="font-semibold text-ink">
                {job.originCity} → {job.destinationCity}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {formatWeight(job.weightKg)} • Departs {formatDateTime(job.departureWindow)}
              </p>
            </div>

            {/* Assigned Truck & Driver */}
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-1.5 text-ink">
                <Truck className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                <span className="font-mono font-medium">
                  {job.vehiclePlate ?? 'No truck assigned'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-muted">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{job.driverName ?? 'No driver assigned'}</span>
              </div>
            </div>

            {/* Conflict Warning */}
            {job.conflictReason && (
              <div className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{job.conflictReason}</span>
              </div>
            )}

            {/* Actions */}
            {canAssignDispatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                <button
                  type="button"
                  onClick={() => setAssigningJob(job)}
                  className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-950/60 dark:text-brand-300"
                >
                  <UserPlus className="h-3 w-3" />
                  {job.driverId ? 'Reassign' : 'Assign'}
                </button>

                {job.driverId && job.status !== 'completed' && (
                  <button
                    type="button"
                    disabled={resendMutation.isPending}
                    onClick={() =>
                      resendMutation.mutate(job.id, {
                        onSuccess: (updated) =>
                          addToast({
                            title: `Dispatch resent to ${updated.driverName ?? 'driver'}`,
                            description: `Mobile manifest pushed for ${updated.reference}.`,
                            variant: 'success',
                          }),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-semibold text-lime-900 hover:bg-lime-200 dark:bg-lime-950 dark:text-lime-300"
                  >
                    <Send className="h-3 w-3" />
                    Resend to driver
                  </button>
                )}

                <select
                  aria-label={`Move ${job.reference} column`}
                  value={job.status}
                  onChange={(e) =>
                    moveMutation.mutate({
                      id: job.id,
                      status: e.target.value as DispatchStatus,
                    })
                  }
                  className="haulora-input w-auto rounded-full py-0.5 text-[10px]"
                >
                  {COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      />

      <AssignDispatchModal
        open={Boolean(assigningJob)}
        onClose={() => setAssigningJob(null)}
        job={assigningJob}
        vehicles={vehiclesQuery.data ?? []}
        drivers={driversQuery.data ?? []}
        allJobs={jobs}
        submitting={assignMutation.isPending}
        onAssign={(jobId, payload) =>
          assignMutation.mutate(
            {
              jobId,
              shipmentId: assigningJob?.shipmentId ?? jobId,
              vehicleId: payload.vehicleId,
              driverId: payload.driverId,
            },
            {
              onSuccess: (updated) => {
                setAssigningJob(null);
                addToast({
                  title: `Dispatched ${updated.reference}`,
                  description: `Assigned ${updated.vehiclePlate} & ${updated.driverName}.`,
                  variant: updated.conflictReason ? 'warning' : 'success',
                });
              },
              onError: (err) =>
                addToast({
                  title: 'Dispatch conflict detected',
                  description: err instanceof Error ? err.message : 'Unable to assign dispatch.',
                  variant: 'error',
                }),
            },
          )
        }
      />
    </div>
  );
}
