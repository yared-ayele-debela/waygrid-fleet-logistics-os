import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Drawer } from '@/components/shared';
import type { Depot, Driver, Vehicle } from '@/types';
import type { VehicleInput } from '@/api/vehicles';
import { applyLaravelValidationErrors } from '@/api/errors';
import { vehiclePayloadSchema, type VehiclePayloadValues } from '@/types/schemas';

export interface VehicleFormDrawerProps {
  open: boolean;
  onClose: () => void;
  vehicle?: Vehicle | null;
  depots: Depot[];
  drivers: Driver[];
  submitting: boolean;
  serverError?: unknown;
  onSubmit: (values: VehicleInput) => void;
}

export function VehicleFormDrawer({
  open,
  onClose,
  vehicle,
  depots,
  drivers,
  submitting,
  serverError,
  onSubmit,
}: VehicleFormDrawerProps) {
  const isEditing = Boolean(vehicle);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<VehiclePayloadValues>({
    resolver: zodResolver(vehiclePayloadSchema),
    defaultValues: {
      plate: '',
      vin: '',
      make: 'Volvo',
      model: 'FH16 Aero',
      year: 2025,
      type: 'Semi-Truck',
      capacityKg: 26000,
      volumeM3: 88,
      status: 'active',
      depotId: depots[0]?.id ?? '1',
      driverId: null,
      odometerKm: 25000,
      nextServiceKm: 55000,
      nextServiceDate: '2027-02-15',
      fuelType: 'Diesel',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (vehicle) {
      reset({
        plate: vehicle.plate,
        vin: vehicle.vin,
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        type: vehicle.type,
        capacityKg: vehicle.capacityKg,
        volumeM3: vehicle.volumeM3,
        status: vehicle.status,
        depotId: vehicle.depotId || depots[0]?.id || '1',
        driverId: vehicle.driverId ?? '',
        odometerKm: vehicle.odometerKm,
        nextServiceKm: vehicle.nextServiceKm,
        nextServiceDate: vehicle.nextServiceDate,
        fuelType: vehicle.fuelType,
      });
    } else {
      reset({
        plate: '',
        vin: `HL2026${Math.floor(100000000 + Math.random() * 899999999)}`,
        make: 'Volvo',
        model: 'FH16 Aero',
        year: 2025,
        type: 'Semi-Truck',
        capacityKg: 26000,
        volumeM3: 88,
        status: 'active',
        depotId: depots[0]?.id ?? '1',
        driverId: '',
        odometerKm: 12000,
        nextServiceKm: 42000,
        nextServiceDate: '2027-02-15',
        fuelType: 'Diesel',
      });
    }
  }, [open, vehicle, depots, reset]);

  useEffect(() => {
    if (!serverError) return;
    applyLaravelValidationErrors(serverError, setError, {
      capacity_kg: 'capacityKg',
      pallet_capacity: 'volumeM3',
      depot_id: 'depotId',
      current_driver_id: 'driverId',
      odometer_km: 'odometerKm',
      fuel_type: 'fuelType',
    });
  }, [serverError, setError]);

  const handleFormSubmit = (values: VehiclePayloadValues) => {
    onSubmit({
      ...values,
      driverId: values.driverId ? values.driverId : null,
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Vehicle • ${vehicle?.plate}` : 'Add Fleet Vehicle'}
      subtitle={
        isEditing
          ? 'Update specifications, assignment, and service schedule.'
          : 'Register a new commercial unit to Waygrid fleet operations.'
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="haulora-vehicle-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Register Vehicle'}
          </button>
        </>
      }
    >
      <form
        id="haulora-vehicle-form"
        onSubmit={handleSubmit(handleFormSubmit)}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="veh-plate" className="block text-xs font-semibold text-ink">
              License Plate *
            </label>
            <input
              id="veh-plate"
              {...register('plate')}
              placeholder="NL-482-HL"
              className="haulora-input mt-1 uppercase"
            />
            {errors.plate && (
              <p className="mt-1 text-xs text-rose-600">{errors.plate.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-vin" className="block text-xs font-semibold text-ink">
              VIN *
            </label>
            <input
              id="veh-vin"
              {...register('vin')}
              placeholder="HL2025RT1048290"
              className="haulora-input mt-1 uppercase"
            />
            {errors.vin && (
              <p className="mt-1 text-xs text-rose-600">{errors.vin.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-make" className="block text-xs font-semibold text-ink">
              Make *
            </label>
            <input id="veh-make" {...register('make')} className="haulora-input mt-1" />
            {errors.make && (
              <p className="mt-1 text-xs text-rose-600">{errors.make.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-model" className="block text-xs font-semibold text-ink">
              Model *
            </label>
            <input id="veh-model" {...register('model')} className="haulora-input mt-1" />
            {errors.model && (
              <p className="mt-1 text-xs text-rose-600">{errors.model.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-year" className="block text-xs font-semibold text-ink">
              Model Year
            </label>
            <input
              id="veh-year"
              type="number"
              {...register('year')}
              className="haulora-input mt-1"
            />
            {errors.year && (
              <p className="mt-1 text-xs text-rose-600">{errors.year.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-type" className="block text-xs font-semibold text-ink">
              Vehicle Type
            </label>
            <select id="veh-type" {...register('type')} className="haulora-input mt-1">
              <option value="Semi-Truck">Semi-Truck</option>
              <option value="Refrigerated">Refrigerated</option>
              <option value="Box Truck">Box Truck</option>
              <option value="Flatbed">Flatbed</option>
              <option value="Tanker">Tanker</option>
              <option value="Sprinter Van">Sprinter Van</option>
            </select>
          </div>

          <div>
            <label htmlFor="veh-capacity" className="block text-xs font-semibold text-ink">
              Max Payload (kg)
            </label>
            <input
              id="veh-capacity"
              type="number"
              {...register('capacityKg')}
              className="haulora-input mt-1"
            />
            {errors.capacityKg && (
              <p className="mt-1 text-xs text-rose-600">{errors.capacityKg.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-volume" className="block text-xs font-semibold text-ink">
              Cargo Volume (m³)
            </label>
            <input
              id="veh-volume"
              type="number"
              {...register('volumeM3')}
              className="haulora-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="veh-status" className="block text-xs font-semibold text-ink">
              Operational Status
            </label>
            <select id="veh-status" {...register('status')} className="haulora-input mt-1">
              <option value="active">Available / Active</option>
              <option value="in_transit">In Transit</option>
              <option value="loading">Loading</option>
              <option value="maintenance">Maintenance</option>
              <option value="out_of_service">Offline / Out of Service</option>
            </select>
          </div>

          <div>
            <label htmlFor="veh-fuel" className="block text-xs font-semibold text-ink">
              Powertrain / Fuel
            </label>
            <select id="veh-fuel" {...register('fuelType')} className="haulora-input mt-1">
              <option value="Diesel">Diesel</option>
              <option value="Electric">Electric</option>
              <option value="LNG">LNG</option>
              <option value="Hybrid">Hybrid</option>
            </select>
          </div>

          <div>
            <label htmlFor="veh-depot" className="block text-xs font-semibold text-ink">
              Home Depot
            </label>
            <select id="veh-depot" {...register('depotId')} className="haulora-input mt-1">
              {depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.region})
                </option>
              ))}
            </select>
            {errors.depotId && (
              <p className="mt-1 text-xs text-rose-600">{errors.depotId.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-driver" className="block text-xs font-semibold text-ink">
              Assigned Driver
            </label>
            <select id="veh-driver" {...register('driverId')} className="haulora-input mt-1">
              <option value="">Unassigned</option>
              {drivers.map((drv) => (
                <option key={drv.id} value={drv.id}>
                  {drv.name} ({drv.licenseClass})
                </option>
              ))}
            </select>
            {errors.driverId && (
              <p className="mt-1 text-xs text-rose-600">{errors.driverId.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="veh-odo" className="block text-xs font-semibold text-ink">
              Odometer (km)
            </label>
            <input
              id="veh-odo"
              type="number"
              {...register('odometerKm')}
              className="haulora-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="veh-next-km" className="block text-xs font-semibold text-ink">
              Next Service (km)
            </label>
            <input
              id="veh-next-km"
              type="number"
              {...register('nextServiceKm')}
              className="haulora-input mt-1"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="veh-next-date" className="block text-xs font-semibold text-ink">
              Next Service Date
            </label>
            <input
              id="veh-next-date"
              type="date"
              {...register('nextServiceDate')}
              className="haulora-input mt-1"
            />
            {errors.nextServiceDate && (
              <p className="mt-1 text-xs text-rose-600">{errors.nextServiceDate.message}</p>
            )}
          </div>
        </div>
      </form>
    </Drawer>
  );
}
