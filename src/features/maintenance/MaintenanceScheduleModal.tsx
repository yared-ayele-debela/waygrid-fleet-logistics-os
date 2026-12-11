import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/shared';
import type { MaintenanceSchedule, Vehicle } from '@/types';
import type { MaintenanceScheduleInput } from '@/api/maintenance';
import { applyLaravelValidationErrors } from '@/api/errors';

const scheduleSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  type: z.string().trim().min(2, 'Service type is required').max(80, 'Maximum 80 characters'),
  intervalKm: z.coerce.number().int().min(1000, 'Minimum interval is 1,000 km'),
  intervalDays: z.coerce.number().int().min(7, 'Minimum interval is 7 days'),
  lastDoneAt: z.string(),
  lastDoneOdometerKm: z.coerce.number().int().min(0, 'Odometer cannot be negative'),
  nextDueAt: z.string(),
  nextDueKm: z.coerce.number().int().min(0, 'Next due km cannot be negative'),
});

type ScheduleFormValues = z.infer<typeof scheduleSchema>;

const PRESET_SERVICE_TYPES = [
  'Oil & Filter Service',
  'Brake Inspection',
  'Tire Rotation & Alignment',
  'DOT / Roadworthiness Inspection',
  'Refrigeration Unit PM',
  'Battery & Electrical Check',
  'Transmission & Axle Fluid',
];

function addDaysIso(baseIso: string, days: number): string {
  const date = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
  }
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export interface MaintenanceScheduleModalProps {
  open: boolean;
  onClose: () => void;
  schedule: MaintenanceSchedule | null;
  vehicles: Vehicle[];
  submitting: boolean;
  serverError?: unknown;
  onSubmit: (values: MaintenanceScheduleInput) => void;
}

export function MaintenanceScheduleModal({
  open,
  onClose,
  schedule,
  vehicles,
  submitting,
  serverError,
  onSubmit,
}: MaintenanceScheduleModalProps) {
  const isEditing = Boolean(schedule);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      vehicleId: vehicles[0]?.id ?? '',
      type: 'Oil & Filter Service',
      intervalKm: 30000,
      intervalDays: 180,
      lastDoneAt: new Date().toISOString().slice(0, 10),
      lastDoneOdometerKm: vehicles[0]?.odometerKm ?? 0,
      nextDueAt: addDaysIso(new Date().toISOString().slice(0, 10), 180),
      nextDueKm: (vehicles[0]?.odometerKm ?? 0) + 30000,
    },
  });

  useEffect(() => {
    if (!open) return;

    if (schedule) {
      reset({
        vehicleId: schedule.vehicleId,
        type: schedule.type,
        intervalKm: schedule.intervalKm,
        intervalDays: schedule.intervalDays,
        lastDoneAt: schedule.lastDoneAt ?? new Date().toISOString().slice(0, 10),
        lastDoneOdometerKm: schedule.lastDoneOdometerKm,
        nextDueAt: schedule.nextDueAt ?? addDaysIso(new Date().toISOString().slice(0, 10), schedule.intervalDays),
        nextDueKm: schedule.nextDueKm,
      });
      return;
    }

    const firstVehicle = vehicles[0];
    const today = new Date().toISOString().slice(0, 10);
    const odo = firstVehicle?.odometerKm ?? 0;
    reset({
      vehicleId: firstVehicle?.id ?? '',
      type: 'Oil & Filter Service',
      intervalKm: 30000,
      intervalDays: 180,
      lastDoneAt: today,
      lastDoneOdometerKm: odo,
      nextDueAt: addDaysIso(today, 180),
      nextDueKm: odo + 30000,
    });
  }, [open, schedule, vehicles, reset]);

  useEffect(() => {
    if (!serverError) return;
    applyLaravelValidationErrors(serverError, setError, {
      vehicle_id: 'vehicleId',
      interval_km: 'intervalKm',
      interval_days: 'intervalDays',
      last_done_at: 'lastDoneAt',
      last_done_odometer_km: 'lastDoneOdometerKm',
      next_due_at: 'nextDueAt',
      next_due_km: 'nextDueKm',
    });
  }, [serverError, setError]);

  const watchedVehicleId = watch('vehicleId');
  const watchedIntervalKm = watch('intervalKm');
  const watchedIntervalDays = watch('intervalDays');
  const watchedLastDoneAt = watch('lastDoneAt');
  const watchedLastOdo = watch('lastDoneOdometerKm');

  const handleVehicleChange = (nextVehicleId: string) => {
    setValue('vehicleId', nextVehicleId, { shouldValidate: true });
    if (isEditing) return;
    const found = vehicles.find((v) => v.id === nextVehicleId);
    if (found) {
      setValue('lastDoneOdometerKm', found.odometerKm);
      setValue('nextDueKm', found.odometerKm + (Number(watchedIntervalKm) || 30000));
    }
  };

  const recalculateDue = () => {
    const baseDate = watchedLastDoneAt || new Date().toISOString().slice(0, 10);
    const days = Number(watchedIntervalDays) || 180;
    const km = Number(watchedIntervalKm) || 30000;
    const odo = Number(watchedLastOdo) || 0;
    setValue('nextDueAt', addDaysIso(baseDate, days));
    setValue('nextDueKm', odo + km);
  };

  const handleSave = (values: ScheduleFormValues) => {
    onSubmit({
      vehicleId: values.vehicleId,
      type: values.type,
      intervalKm: values.intervalKm,
      intervalDays: values.intervalDays,
      lastDoneAt: values.lastDoneAt || null,
      lastDoneOdometerKm: values.lastDoneOdometerKm,
      nextDueAt: values.nextDueAt || null,
      nextDueKm: values.nextDueKm,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Maintenance Schedule' : 'New Recurring Maintenance Schedule'}
      description="Configure preventive service intervals by kilometers and calendar days."
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="maintenance-schedule-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Creating...'
              : isEditing
                ? 'Save Schedule'
                : 'Add Schedule'}
          </button>
        </>
      }
    >
      <form
        id="maintenance-schedule-form"
        onSubmit={handleSubmit(handleSave)}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="ms-vehicle" className="block text-xs font-semibold text-ink">
              Vehicle *
            </label>
            <select
              id="ms-vehicle"
              value={watchedVehicleId}
              disabled={isEditing}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className="haulora-input mt-1 disabled:opacity-60"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model} ({v.odometerKm.toLocaleString()} km)
                </option>
              ))}
            </select>
            {errors.vehicleId && (
              <p className="mt-1 text-xs text-rose-600">{errors.vehicleId.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="ms-type" className="block text-xs font-semibold text-ink">
              Service Type *
            </label>
            <input
              id="ms-type"
              list="pm-service-presets"
              placeholder="e.g. Oil & Filter Service, Brake Inspection"
              {...register('type')}
              className="haulora-input mt-1"
            />
            <datalist id="pm-service-presets">
              {PRESET_SERVICE_TYPES.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
            {errors.type && <p className="mt-1 text-xs text-rose-600">{errors.type.message}</p>}
          </div>

          <div>
            <label htmlFor="ms-interval-km" className="block text-xs font-semibold text-ink">
              Interval (km) *
            </label>
            <input
              id="ms-interval-km"
              type="number"
              min={1000}
              step={1000}
              {...register('intervalKm')}
              className="haulora-input mt-1"
            />
            {errors.intervalKm && (
              <p className="mt-1 text-xs text-rose-600">{errors.intervalKm.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="ms-interval-days" className="block text-xs font-semibold text-ink">
              Interval (days) *
            </label>
            <input
              id="ms-interval-days"
              type="number"
              min={7}
              step={1}
              {...register('intervalDays')}
              className="haulora-input mt-1"
            />
            {errors.intervalDays && (
              <p className="mt-1 text-xs text-rose-600">{errors.intervalDays.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="ms-last-done" className="block text-xs font-semibold text-ink">
              Last Serviced Date
            </label>
            <input
              id="ms-last-done"
              type="date"
              {...register('lastDoneAt')}
              className="haulora-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="ms-last-odo" className="block text-xs font-semibold text-ink">
              Last Serviced Odometer (km)
            </label>
            <input
              id="ms-last-odo"
              type="number"
              min={0}
              {...register('lastDoneOdometerKm')}
              className="haulora-input mt-1"
            />
            {errors.lastDoneOdometerKm && (
              <p className="mt-1 text-xs text-rose-600">{errors.lastDoneOdometerKm.message}</p>
            )}
          </div>

          <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-subtle/60 px-3 py-2 text-xs">
            <span className="text-muted">Auto-fill next due date &amp; km from interval?</span>
            <button
              type="button"
              onClick={recalculateDue}
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              Recalculate Next Due
            </button>
          </div>

          <div>
            <label htmlFor="ms-next-date" className="block text-xs font-semibold text-ink">
              Next Due Date
            </label>
            <input
              id="ms-next-date"
              type="date"
              {...register('nextDueAt')}
              className="haulora-input mt-1"
            />
            {errors.nextDueAt && (
              <p className="mt-1 text-xs text-rose-600">{errors.nextDueAt.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="ms-next-km" className="block text-xs font-semibold text-ink">
              Next Due Odometer (km)
            </label>
            <input
              id="ms-next-km"
              type="number"
              min={0}
              {...register('nextDueKm')}
              className="haulora-input mt-1"
            />
            {errors.nextDueKm && (
              <p className="mt-1 text-xs text-rose-600">{errors.nextDueKm.message}</p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
