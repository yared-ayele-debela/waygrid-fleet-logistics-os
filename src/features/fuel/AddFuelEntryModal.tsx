import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/shared';
import type { Driver, Vehicle } from '@/types';
import type { CreateFuelEntryInput } from '@/api/fuel';

const fuelSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  driverId: z.string().min(1, 'Select a driver'),
  date: z.string().min(1, 'Date is required'),
  station: z.string().min(2, 'Fuel station name required'),
  city: z.string().min(2, 'City is required'),
  liters: z.coerce.number().min(10).max(1500),
  pricePerLiterUsd: z.coerce.number().min(0.4).max(5),
  odometerKm: z.coerce.number().min(0),
  kmSinceLastFill: z.coerce.number().min(20).max(4000),
});

type FuelFormValues = z.infer<typeof fuelSchema>;

export interface AddFuelEntryModalProps {
  open: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  drivers: Driver[];
  submitting: boolean;
  onSubmit: (values: CreateFuelEntryInput) => void;
}

export function AddFuelEntryModal({
  open,
  onClose,
  vehicles,
  drivers,
  submitting,
  onSubmit,
}: AddFuelEntryModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FuelFormValues>({
    resolver: zodResolver(fuelSchema),
    defaultValues: {
      vehicleId: vehicles[0]?.id ?? '',
      driverId: drivers[0]?.id ?? '',
      date: '2026-12-10',
      station: 'Shell EuroTruck A2',
      city: 'Utrecht, NL',
      liters: 280,
      pricePerLiterUsd: 1.76,
      odometerKm: 143500,
      kmSinceLastFill: 910,
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      vehicleId: vehicles[0]?.id ?? '',
      driverId: drivers[0]?.id ?? '',
      date: new Date().toISOString().slice(0, 10),
      station: 'Shell EuroTruck A2',
      city: 'Utrecht, NL',
      liters: 280,
      pricePerLiterUsd: 1.76,
      odometerKm: vehicles[0]?.odometerKm ?? 143500,
      kmSinceLastFill: 910,
    });
  }, [open, vehicles, drivers, reset]);

  const handleSave = (values: FuelFormValues) => {
    onSubmit(values);
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Fuel Entry"
      description="Records consumption, calculates cost/km, and flags burns above 38 L/100km."
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="add-fuel-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting ? 'Saving...' : 'Save Fuel Entry'}
          </button>
        </>
      }
    >
      <form id="add-fuel-form" onSubmit={handleSubmit(handleSave)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink">Vehicle *</label>
            <select {...register('vehicleId')} className="haulora-input mt-1">
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Driver *</label>
            <select {...register('driverId')} className="haulora-input mt-1">
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Refill Date *</label>
            <input type="date" {...register('date')} className="haulora-input mt-1" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Station *</label>
            <input {...register('station')} className="haulora-input mt-1" />
            {errors.station && (
              <p className="mt-1 text-xs text-rose-600">{errors.station.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">City *</label>
            <input {...register('city')} className="haulora-input mt-1" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Liters Filled *</label>
            <input type="number" step="0.1" {...register('liters')} className="haulora-input mt-1" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Price / Liter (USD)</label>
            <input
              type="number"
              step="0.01"
              {...register('pricePerLiterUsd')}
              className="haulora-input mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Distance Since Last Fill (km)</label>
            <input type="number" {...register('kmSinceLastFill')} className="haulora-input mt-1" />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Current Odometer (km)</label>
            <input type="number" {...register('odometerKm')} className="haulora-input mt-1" />
          </div>
        </div>
      </form>
    </Modal>
  );
}
