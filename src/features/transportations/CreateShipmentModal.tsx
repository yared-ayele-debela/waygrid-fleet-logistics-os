import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';
import { Modal, Stepper } from '@/components/shared';
import type { Driver, Vehicle } from '@/types';
import type { CreateShipmentInput } from '@/api/shipmentsApi';

const freightUnitSchema = z.object({
  name: z.string().min(2, 'Unit description required'),
  category: z.enum(['Pallet', 'Crate', 'Container', 'Drum', 'Cold Box']),
  weightKg: z.coerce.number().min(50).max(20000),
  volumeM3: z.coerce.number().min(0.5).max(60),
  fragile: z.boolean(),
  temperatureControlled: z.boolean(),
  priority: z.enum(['standard', 'express', 'critical']),
});

const shipmentSchema = z.object({
  customer: z.string().min(2, 'Customer name is required'),
  region: z.enum(['EU', 'US']),
  originCity: z.string().min(2, 'Origin city is required'),
  originCountry: z.string().min(2, 'Origin country code is required'),
  originAddress: z.string().min(4, 'Origin address is required'),
  destinationCity: z.string().min(2, 'Destination city is required'),
  destinationCountry: z.string().min(2, 'Destination country code is required'),
  destinationAddress: z.string().min(4, 'Destination address is required'),
  freightUnits: z.array(freightUnitSchema).min(1, 'Add at least one freight unit'),
  vehicleId: z.string(),
  driverId: z.string(),
  scheduledDeparture: z.string().min(1, 'Departure date/time is required'),
  estimatedArrival: z.string().min(1, 'Estimated arrival is required'),
  notes: z.string(),
});

type ShipmentFormValues = z.infer<typeof shipmentSchema>;

const STEPS = [
  { id: 'route', title: 'Route', subtitle: 'Origin & Destination' },
  { id: 'freight', title: 'Freight Units', subtitle: 'Cargo manifest' },
  { id: 'assign', title: 'Assignment', subtitle: 'Vehicle & Driver' },
  { id: 'schedule', title: 'Schedule', subtitle: 'Timing & Notes' },
];

export interface CreateShipmentModalProps {
  open: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  drivers: Driver[];
  submitting: boolean;
  onSubmit: (values: CreateShipmentInput) => void;
}

export function CreateShipmentModal({
  open,
  onClose,
  vehicles,
  drivers,
  submitting,
  onSubmit,
}: CreateShipmentModalProps) {
  const [step, setStep] = useState(0);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    reset,
    formState: { errors },
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      customer: 'Nordic MedTech GmbH',
      region: 'EU',
      originCity: 'Rotterdam',
      originCountry: 'NL',
      originAddress: 'Maasvlakte Plaza 12',
      destinationCity: 'Berlin',
      destinationCountry: 'DE',
      destinationAddress: 'GVZ Großbeeren 4',
      freightUnits: [
        {
          name: 'Biotech Thermal Pallets',
          category: 'Cold Box',
          weightKg: 1450,
          volumeM3: 4.5,
          fragile: true,
          temperatureControlled: true,
          priority: 'express',
        },
      ],
      vehicleId: '',
      driverId: '',
      scheduledDeparture: '2026-12-11T08:00',
      estimatedArrival: '2026-12-11T19:00',
      notes: 'Requires dock seal scan on arrival.',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'freightUnits',
  });

  const selectedRegion = watch('region');
  const watchedUnits = watch('freightUnits');
  const totalWeight = watchedUnits.reduce((s, u) => s + Number(u.weightKg || 0), 0);

  const regionalVehicles = vehicles.filter((v) => v.region === selectedRegion);
  const regionalDrivers = drivers.filter((d) => d.region === selectedRegion);

  const handleClose = () => {
    setStep(0);
    reset();
    onClose();
  };

  const handleNext = async () => {
    const stepFields: Array<Array<keyof ShipmentFormValues>> = [
      [
        'customer',
        'region',
        'originCity',
        'originCountry',
        'originAddress',
        'destinationCity',
        'destinationCountry',
        'destinationAddress',
      ],
      ['freightUnits'],
      ['vehicleId', 'driverId'],
      ['scheduledDeparture', 'estimatedArrival', 'notes'],
    ];
    const valid = await trigger(stepFields[step]);
    if (valid) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleFinalSubmit = (values: ShipmentFormValues) => {
    onSubmit({
      ...values,
      vehicleId: values.vehicleId || null,
      driverId: values.driverId || null,
    });
    setStep(0);
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create New Shipment"
      description="Configure corridor route, freight units, fleet assignment, and dispatch window."
      size="xl"
      footer={
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={() => (step === 0 ? handleClose() : setStep((s) => s - 1))}
            className="haulora-btn-secondary"
          >
            {step === 0 ? 'Cancel' : 'Back'}
          </button>

          {step < STEPS.length - 1 ? (
            <button type="button" onClick={handleNext} className="haulora-btn-primary">
              Continue
            </button>
          ) : (
            <button
              type="submit"
              form="create-shipment-form"
              disabled={submitting}
              className="haulora-btn-primary"
            >
              {submitting ? 'Creating...' : 'Create Shipment'}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <Stepper steps={STEPS} currentStep={step} onStepClick={(idx) => setStep(idx)} />

        <form
          id="create-shipment-form"
          onSubmit={handleSubmit(handleFinalSubmit)}
          className="space-y-5"
        >
          {/* STEP 1: ORIGIN & DESTINATION */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">Customer *</label>
                  <input {...register('customer')} className="haulora-input mt-1" />
                  {errors.customer && (
                    <p className="mt-1 text-xs text-rose-600">{errors.customer.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Corridor Region</label>
                  <select {...register('region')} className="haulora-input mt-1">
                    <option value="EU">Europe (EU)</option>
                    <option value="US">United States (US)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                    Origin Pickup
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-muted">City *</label>
                      <input {...register('originCity')} className="haulora-input mt-1" />
                      {errors.originCity && (
                        <p className="mt-1 text-xs text-rose-600">{errors.originCity.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted">Country *</label>
                      <input {...register('originCountry')} className="haulora-input mt-1 uppercase" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted">Terminal Address *</label>
                    <input {...register('originAddress')} className="haulora-input mt-1" />
                    {errors.originAddress && (
                      <p className="mt-1 text-xs text-rose-600">{errors.originAddress.message}</p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-lime-700 dark:text-lime-300">
                    Destination Drop-off
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-muted">City *</label>
                      <input {...register('destinationCity')} className="haulora-input mt-1" />
                      {errors.destinationCity && (
                        <p className="mt-1 text-xs text-rose-600">{errors.destinationCity.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted">Country *</label>
                      <input {...register('destinationCountry')} className="haulora-input mt-1 uppercase" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted">Warehouse Address *</label>
                    <input {...register('destinationAddress')} className="haulora-input mt-1" />
                    {errors.destinationAddress && (
                      <p className="mt-1 text-xs text-rose-600">{errors.destinationAddress.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: FREIGHT UNITS */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Freight Units ({fields.length}) — Total {totalWeight.toLocaleString()} kg
                  </h3>
                  <p className="text-xs text-muted">
                    Specify pallets, crates, or temperature-controlled units for bay planning.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    append({
                      name: 'Industrial Pallet Cargo',
                      category: 'Pallet',
                      weightKg: 1200,
                      volumeM3: 3.8,
                      fragile: false,
                      temperatureControlled: false,
                      priority: 'standard',
                    })
                  }
                  className="haulora-btn-secondary py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Unit
                </button>
              </div>

              <div className="space-y-3">
                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-brand-700 dark:text-brand-300">
                        Unit #{index + 1}
                      </span>
                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          aria-label={`Remove unit ${index + 1}`}
                          className="rounded-lg p-1 text-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-muted">Cargo Name *</label>
                        <input
                          {...register(`freightUnits.${index}.name`)}
                          className="haulora-input mt-1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted">Category</label>
                        <select
                          {...register(`freightUnits.${index}.category`)}
                          className="haulora-input mt-1"
                        >
                          <option value="Pallet">Pallet</option>
                          <option value="Crate">Crate</option>
                          <option value="Container">Container</option>
                          <option value="Cold Box">Cold Box</option>
                          <option value="Drum">Drum</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-muted">Priority</label>
                        <select
                          {...register(`freightUnits.${index}.priority`)}
                          className="haulora-input mt-1"
                        >
                          <option value="standard">Standard</option>
                          <option value="express">Express</option>
                          <option value="critical">Critical</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-muted">Weight (kg)</label>
                        <input
                          type="number"
                          {...register(`freightUnits.${index}.weightKg`)}
                          className="haulora-input mt-1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted">Volume (m³)</label>
                        <input
                          type="number"
                          step="0.1"
                          {...register(`freightUnits.${index}.volumeM3`)}
                          className="haulora-input mt-1"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-end gap-4 pb-1.5">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            {...register(`freightUnits.${index}.fragile`)}
                            className="rounded border-border text-brand-600 focus:ring-brand-500"
                          />
                          Fragile
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            {...register(`freightUnits.${index}.temperatureControlled`)}
                            className="rounded border-border text-brand-600 focus:ring-brand-500"
                          />
                          Cold-Chain
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: VEHICLE & DRIVER */}
          {step === 2 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3">
                <h3 className="text-sm font-semibold text-ink">Assign Vehicle ({selectedRegion})</h3>
                <p className="text-xs text-muted">
                  Leave unassigned to place this shipment into the Dispatch queue.
                </p>
                <select {...register('vehicleId')} className="haulora-input">
                  <option value="">Unassigned (Queue for Dispatch)</option>
                  {regionalVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.make} {v.model} ({v.capacityKg.toLocaleString()} kg)
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-3">
                <h3 className="text-sm font-semibold text-ink">Assign Driver ({selectedRegion})</h3>
                <p className="text-xs text-muted">
                  Select an available operator licensed for {selectedRegion} corridors.
                </p>
                <select {...register('driverId')} className="haulora-input">
                  <option value="">Unassigned (Queue for Dispatch)</option>
                  {regionalDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.licenseClass} • {d.availability})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* STEP 4: SCHEDULE & NOTES */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Scheduled Departure *
                  </label>
                  <input
                    type="datetime-local"
                    {...register('scheduledDeparture')}
                    className="haulora-input mt-1"
                  />
                  {errors.scheduledDeparture && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.scheduledDeparture.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink">
                    Estimated Arrival (ETA) *
                  </label>
                  <input
                    type="datetime-local"
                    {...register('estimatedArrival')}
                    className="haulora-input mt-1"
                  />
                  {errors.estimatedArrival && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.estimatedArrival.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink">
                  Handling &amp; Dock Instructions
                </label>
                <textarea
                  rows={3}
                  {...register('notes')}
                  className="haulora-input mt-1"
                />
              </div>
            </div>
          )}
        </form>
      </div>
    </Modal>
  );
}
