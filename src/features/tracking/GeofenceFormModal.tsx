import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Crosshair, MapPin } from 'lucide-react';
import { Modal } from '@/components/shared';
import type { Geofence } from '@/types';
import type { GeofenceInput } from '@/api/tracking';
import { applyLaravelValidationErrors } from '@/api/errors';
import { cn } from '@/lib/cn';

const geofenceSchema = z.object({
  name: z.string().trim().min(2, 'Zone name is required').max(120, 'Maximum 120 characters'),
  type: z.enum(['depot', 'warehouse', 'customer', 'restricted']),
  lat: z.coerce.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
  lng: z.coerce.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
  radiusMeters: z.coerce
    .number()
    .int('Radius must be a whole number')
    .min(100, 'Minimum radius is 100 m')
    .max(250000, 'Maximum radius is 250,000 m (250 km)'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Enter a valid 6-digit hex color'),
});

export type GeofenceFormValues = z.infer<typeof geofenceSchema>;

const COLOR_SWATCHES = [
  { label: 'Brand Violet', hex: '#7C3AED' },
  { label: 'Sky Blue', hex: '#0EA5E9' },
  { label: 'Lime Green', hex: '#84CC16' },
  { label: 'Amber', hex: '#F59E0B' },
  { label: 'Restricted Red', hex: '#EF4444' },
];

export interface GeofenceFormModalProps {
  open: boolean;
  onClose: () => void;
  geofence: Geofence | null;
  draftValues?: Partial<GeofenceFormValues> | null;
  selectedVehicleCoords?: { lat: number; lng: number; plate: string } | null;
  submitting: boolean;
  serverError?: unknown;
  onRequestMapPick: (currentDraft: GeofenceFormValues) => void;
  onSubmit: (values: GeofenceInput) => void;
}

export function GeofenceFormModal({
  open,
  onClose,
  geofence,
  draftValues,
  selectedVehicleCoords,
  submitting,
  serverError,
  onRequestMapPick,
  onSubmit,
}: GeofenceFormModalProps) {
  const isEditing = Boolean(geofence);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<GeofenceFormValues>({
    resolver: zodResolver(geofenceSchema),
    defaultValues: {
      name: '',
      type: 'depot',
      lat: 51.9244,
      lng: 4.4777,
      radiusMeters: 15000,
      color: '#7C3AED',
    },
  });

  useEffect(() => {
    if (!open) return;

    if (draftValues) {
      reset({
        name: draftValues.name ?? geofence?.name ?? '',
        type: draftValues.type ?? geofence?.type ?? 'depot',
        lat: draftValues.lat ?? geofence?.lat ?? 51.9244,
        lng: draftValues.lng ?? geofence?.lng ?? 4.4777,
        radiusMeters: draftValues.radiusMeters ?? geofence?.radiusMeters ?? 15000,
        color: draftValues.color ?? geofence?.color ?? '#7C3AED',
      });
      return;
    }

    if (geofence) {
      reset({
        name: geofence.name,
        type: geofence.type,
        lat: geofence.lat,
        lng: geofence.lng,
        radiusMeters: geofence.radiusMeters,
        color: geofence.color || '#7C3AED',
      });
      return;
    }

    reset({
      name: '',
      type: 'depot',
      lat: selectedVehicleCoords?.lat ?? 51.9244,
      lng: selectedVehicleCoords?.lng ?? 4.4777,
      radiusMeters: 15000,
      color: '#7C3AED',
    });
  }, [open, geofence, draftValues, selectedVehicleCoords, reset]);

  useEffect(() => {
    if (!serverError) return;
    applyLaravelValidationErrors(serverError, setError, {
      center_lat: 'lat',
      center_lng: 'lng',
      radius_m: 'radiusMeters',
    });
  }, [serverError, setError]);

  const radiusVal = Number(watch('radiusMeters')) || 100;
  const colorVal = watch('color');

  const formatRadiusLabel = (meters: number) =>
    meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Geofence: ${geofence?.name}` : 'Create Geofence Zone'}
      description="Define circular depot, customer, warehouse, or restricted zones for live map monitoring."
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="geofence-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Creating...'
              : isEditing
                ? 'Save Geofence'
                : 'Create Geofence'}
          </button>
        </>
      }
    >
      <form
        id="geofence-form"
        onSubmit={handleSubmit((vals) => onSubmit(vals))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="gf-name" className="block text-xs font-semibold text-ink">
              Zone Name *
            </label>
            <input
              id="gf-name"
              placeholder="e.g. Rotterdam Maasvlakte Port Zone"
              {...register('name')}
              className="haulora-input mt-1"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="gf-type" className="block text-xs font-semibold text-ink">
              Zone Type
            </label>
            <select id="gf-type" {...register('type')} className="haulora-input mt-1">
              <option value="depot">Depot</option>
              <option value="warehouse">Warehouse</option>
              <option value="customer">Customer Site</option>
              <option value="restricted">Restricted Zone</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-ink">Zone Color</span>
            <div className="mt-1.5 flex items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => setValue('color', swatch.hex, { shouldValidate: true })}
                  aria-label={swatch.label}
                  title={swatch.label}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition-transform',
                    colorVal?.toLowerCase() === swatch.hex.toLowerCase()
                      ? 'scale-110 border-ink ring-2 ring-brand-400'
                      : 'border-white dark:border-slate-800',
                  )}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
              <input
                aria-label="Custom hex color"
                {...register('color')}
                className="haulora-input w-24 py-1 font-mono text-xs"
              />
            </div>
            {errors.color && <p className="mt-1 text-xs text-rose-600">{errors.color.message}</p>}
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle/60 px-3 py-2 text-xs">
            <span className="text-muted">Set center coordinates:</span>
            <div className="flex flex-wrap items-center gap-2">
              {selectedVehicleCoords && (
                <button
                  type="button"
                  onClick={() => {
                    setValue('lat', Number(selectedVehicleCoords.lat.toFixed(5)), {
                      shouldValidate: true,
                    });
                    setValue('lng', Number(selectedVehicleCoords.lng.toFixed(5)), {
                      shouldValidate: true,
                    });
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Use {selectedVehicleCoords.plate}
                </button>
              )}
              <button
                type="button"
                onClick={() => onRequestMapPick(getValues())}
                className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700"
              >
                <Crosshair className="h-3 w-3" />
                Pick on Map
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="gf-lat" className="block text-xs font-semibold text-ink">
              Center Latitude *
            </label>
            <input
              id="gf-lat"
              type="number"
              step="0.00001"
              {...register('lat')}
              className="haulora-input mt-1 font-mono"
            />
            {errors.lat && <p className="mt-1 text-xs text-rose-600">{errors.lat.message}</p>}
          </div>

          <div>
            <label htmlFor="gf-lng" className="block text-xs font-semibold text-ink">
              Center Longitude *
            </label>
            <input
              id="gf-lng"
              type="number"
              step="0.00001"
              {...register('lng')}
              className="haulora-input mt-1 font-mono"
            />
            {errors.lng && <p className="mt-1 text-xs text-rose-600">{errors.lng.message}</p>}
          </div>

          <div className="sm:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="gf-radius" className="text-xs font-semibold text-ink">
                Radius (meters) *
              </label>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                {formatRadiusLabel(radiusVal)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={100}
                max={100000}
                step={100}
                value={Math.min(100000, Math.max(100, radiusVal))}
                onChange={(e) =>
                  setValue('radiusMeters', Number(e.target.value), { shouldValidate: true })
                }
                aria-label="Geofence radius slider"
                className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-subtle accent-brand-600"
              />
              <input
                id="gf-radius"
                type="number"
                min={100}
                max={250000}
                step={100}
                {...register('radiusMeters')}
                className="haulora-input w-28 font-mono text-xs"
              />
            </div>
            {errors.radiusMeters && (
              <p className="text-xs text-rose-600">{errors.radiusMeters.message}</p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
