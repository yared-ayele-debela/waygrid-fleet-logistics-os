import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '@/components/shared';
import type { DispatchJob, Driver, Vehicle } from '@/types';
import { daysUntil, formatWeight } from '@/lib/format';

const assignSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  driverId: z.string().min(1, 'Select a driver'),
});

type AssignValues = z.infer<typeof assignSchema>;

export interface AssignDispatchModalProps {
  open: boolean;
  onClose: () => void;
  job: DispatchJob | null;
  vehicles: Vehicle[];
  drivers: Driver[];
  allJobs: DispatchJob[];
  submitting: boolean;
  onAssign: (jobId: string, payload: AssignValues) => void;
}

export function AssignDispatchModal({
  open,
  onClose,
  job,
  vehicles,
  drivers,
  allJobs,
  submitting,
  onAssign,
}: AssignDispatchModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<AssignValues>({
    resolver: zodResolver(assignSchema),
    defaultValues: { vehicleId: '', driverId: '' },
  });

  useEffect(() => {
    if (open && job) {
      reset({
        vehicleId: job.vehicleId ?? '',
        driverId: job.driverId ?? '',
      });
    }
  }, [open, job, reset]);

  const selectedVehicleId = watch('vehicleId');
  const selectedDriverId = watch('driverId');

  const previewConflicts: string[] = [];
  if (job && selectedVehicleId) {
    const veh = vehicles.find((v) => v.id === selectedVehicleId);
    if (veh) {
      if (veh.status === 'maintenance' || veh.status === 'out_of_service') {
        previewConflicts.push(`Vehicle ${veh.plate} is in ${veh.status.replace('_', ' ')}.`);
      }
      if (job.weightKg > veh.capacityKg) {
        previewConflicts.push(
          `Shipment weight (${formatWeight(job.weightKg)}) exceeds ${veh.plate} limit (${formatWeight(veh.capacityKg)}).`,
        );
      }
      const busy = allJobs.find(
        (other) =>
          other.id !== job.id &&
          other.status !== 'completed' &&
          other.status !== 'unassigned' &&
          other.vehicleId === veh.id,
      );
      if (busy) {
        previewConflicts.push(`Vehicle ${veh.plate} is already booked on ${busy.reference}.`);
      }
    }
  }

  if (job && selectedDriverId) {
    const drv = drivers.find((d) => d.id === selectedDriverId);
    if (drv) {
      if (daysUntil(drv.licenseExpiry) < 0) {
        previewConflicts.push(`Driver ${drv.name}'s commercial license is expired.`);
      }
      if (drv.availability === 'on_leave') {
        previewConflicts.push(`Driver ${drv.name} is marked On Leave.`);
      }
      const busy = allJobs.find(
        (other) =>
          other.id !== job.id &&
          other.status !== 'completed' &&
          other.status !== 'unassigned' &&
          other.driverId === drv.id,
      );
      if (busy) {
        previewConflicts.push(`Driver ${drv.name} is already assigned to ${busy.reference}.`);
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={job ? `Assign Dispatch • ${job.reference}` : 'Assign Dispatch'}
      description={
        job
          ? `${job.originCity} → ${job.destinationCity} • ${formatWeight(job.weightKg)} • ${job.customer}`
          : undefined
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="assign-dispatch-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting ? 'Dispatching...' : 'Assign & Notify Driver'}
          </button>
        </>
      }
    >
      <form
        id="assign-dispatch-form"
        onSubmit={handleSubmit((values) => job && onAssign(job.id, values))}
        className="space-y-4"
      >
        <div>
          <label htmlFor="dsp-veh" className="block text-xs font-semibold text-ink">
            Select Vehicle *
          </label>
          <select id="dsp-veh" {...register('vehicleId')} className="haulora-input mt-1">
            <option value="">Choose a truck...</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model} ({formatWeight(v.capacityKg)} • {v.status})
              </option>
            ))}
          </select>
          {errors.vehicleId && (
            <p className="mt-1 text-xs text-rose-600">{errors.vehicleId.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="dsp-drv" className="block text-xs font-semibold text-ink">
            Select Driver *
          </label>
          <select id="dsp-drv" {...register('driverId')} className="haulora-input mt-1">
            <option value="">Choose a driver...</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.licenseClass} • {d.availability}
                {daysUntil(d.licenseExpiry) < 0 ? ' • EXPIRED CDL' : ''})
              </option>
            ))}
          </select>
          {errors.driverId && (
            <p className="mt-1 text-xs text-rose-600">{errors.driverId.message}</p>
          )}
        </div>

        {previewConflicts.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200 space-y-1"
          >
            <p className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Conflict Detection Warning
            </p>
            {previewConflicts.map((msg) => (
              <p key={msg}>• {msg}</p>
            ))}
          </div>
        )}
      </form>
    </Modal>
  );
}
