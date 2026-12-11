import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Drawer } from '@/components/shared';
import type { Depot, Driver, Vehicle } from '@/types';
import type { DriverInput } from '@/api/drivers';
import { applyLaravelValidationErrors } from '@/api/errors';

const driverSchema = z.object({
  name: z.string().min(3, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(6, 'Phone number is required'),
  licenseNumber: z.string().min(5, 'License number is required'),
  licenseClass: z.enum(['CDL-A', 'CDL-B', 'CE', 'C1E']),
  licenseExpiry: z.string().min(1, 'License expiry date is required'),
  availability: z.enum(['available', 'on_duty', 'driving', 'off_duty', 'on_leave']),
  depotId: z.string().min(1, 'Select a depot'),
  assignedVehicleId: z.string().nullable(),
});

type DriverFormValues = z.infer<typeof driverSchema>;

export interface DriverFormDrawerProps {
  open: boolean;
  onClose: () => void;
  driver?: Driver | null;
  depots: Depot[];
  vehicles: Vehicle[];
  submitting: boolean;
  serverError?: unknown;
  onSubmit: (values: DriverInput) => void;
}

export function DriverFormDrawer({
  open,
  onClose,
  driver,
  depots,
  vehicles,
  submitting,
  serverError,
  onSubmit,
}: DriverFormDrawerProps) {
  const isEditing = Boolean(driver);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<DriverFormValues>({
    resolver: zodResolver(driverSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      licenseNumber: '',
      licenseClass: 'CE',
      licenseExpiry: '2028-06-30',
      availability: 'available',
      depotId: depots[0]?.id ?? '',
      assignedVehicleId: null,
    },
  });

  useEffect(() => {
    if (serverError) {
      applyLaravelValidationErrors(serverError, setError);
    }
  }, [serverError, setError]);

  useEffect(() => {
    if (!open) return;
    if (driver) {
      reset({
        name: driver.name,
        email: driver.email,
        phone: driver.phone,
        licenseNumber: driver.licenseNumber,
        licenseClass: driver.licenseClass,
        licenseExpiry: driver.licenseExpiry,
        availability: driver.availability,
        depotId: driver.depotId,
        assignedVehicleId: driver.assignedVehicleId ?? '',
      });
    } else {
      reset({
        name: '',
        email: '',
        phone: '+31 6 5512 0094',
        licenseNumber: `EU-NL-${Math.floor(100000 + Math.random() * 899999)}`,
        licenseClass: 'CE',
        licenseExpiry: '2028-06-30',
        availability: 'available',
        depotId: depots[0]?.id ?? '',
        assignedVehicleId: '',
      });
    }
  }, [open, driver, depots, reset]);

  const handleFormSubmit = (values: DriverFormValues) => {
    onSubmit({
      ...values,
      assignedVehicleId: values.assignedVehicleId ? values.assignedVehicleId : null,
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Driver • ${driver?.name}` : 'Add Fleet Driver'}
      subtitle="Manage commercial license credentials, depot assignment, and availability."
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="haulora-driver-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Driver'}
          </button>
        </>
      }
    >
      <form
        id="haulora-driver-form"
        onSubmit={handleSubmit(handleFormSubmit)}
        className="space-y-4"
      >
        <div>
          <label htmlFor="drv-name" className="block text-xs font-semibold text-ink">
            Full Name *
          </label>
          <input id="drv-name" {...register('name')} className="haulora-input mt-1" />
          {errors.name && (
            <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="drv-email" className="block text-xs font-semibold text-ink">
              Email *
            </label>
            <input
              id="drv-email"
              type="email"
              {...register('email')}
              className="haulora-input mt-1"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="drv-phone" className="block text-xs font-semibold text-ink">
              Phone *
            </label>
            <input id="drv-phone" {...register('phone')} className="haulora-input mt-1" />
            {errors.phone && (
              <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="drv-lic-num" className="block text-xs font-semibold text-ink">
              License Number *
            </label>
            <input
              id="drv-lic-num"
              {...register('licenseNumber')}
              className="haulora-input mt-1 uppercase"
            />
            {errors.licenseNumber && (
              <p className="mt-1 text-xs text-rose-600">{errors.licenseNumber.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="drv-lic-class" className="block text-xs font-semibold text-ink">
              License Class
            </label>
            <select id="drv-lic-class" {...register('licenseClass')} className="haulora-input mt-1">
              <option value="CE">CE (EU Heavy Articulated)</option>
              <option value="C1E">C1E (EU Medium Trailer)</option>
              <option value="CDL-A">CDL-A (US Heavy Combo)</option>
              <option value="CDL-B">CDL-B (US Straight Truck)</option>
            </select>
          </div>

          <div>
            <label htmlFor="drv-expiry" className="block text-xs font-semibold text-ink">
              License Expiry *
            </label>
            <input
              id="drv-expiry"
              type="date"
              {...register('licenseExpiry')}
              className="haulora-input mt-1"
            />
            {errors.licenseExpiry && (
              <p className="mt-1 text-xs text-rose-600">{errors.licenseExpiry.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="drv-avail" className="block text-xs font-semibold text-ink">
              Availability
            </label>
            <select id="drv-avail" {...register('availability')} className="haulora-input mt-1">
              <option value="available">Available</option>
              <option value="on_duty">On Duty</option>
              <option value="driving">Driving</option>
              <option value="off_duty">Off Duty</option>
              <option value="on_leave">On Leave</option>
            </select>
          </div>

          <div>
            <label htmlFor="drv-depot" className="block text-xs font-semibold text-ink">
              Home Depot
            </label>
            <select id="drv-depot" {...register('depotId')} className="haulora-input mt-1">
              {depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="drv-veh" className="block text-xs font-semibold text-ink">
              Assigned Vehicle
            </label>
            <select
              id="drv-veh"
              {...register('assignedVehicleId')}
              className="haulora-input mt-1"
            >
              <option value="">Unassigned</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
