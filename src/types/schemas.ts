import { z } from 'zod';

export const vehiclePayloadSchema = z.object({
  plate: z.string().min(4, 'License plate must be at least 4 characters').max(32),
  vin: z.string().min(8, 'VIN must be at least 8 characters').max(40),
  make: z.string().min(2, 'Make is required').max(80),
  model: z.string().min(2, 'Model is required').max(100),
  year: z.coerce.number().int().min(1995).max(2030),
  type: z.enum([
    'Semi-Truck',
    'Box Truck',
    'Refrigerated',
    'Flatbed',
    'Tanker',
    'Sprinter Van',
  ]),
  capacityKg: z.coerce.number().min(500).max(60000),
  volumeM3: z.coerce.number().min(8).max(120),
  status: z.enum([
    'active',
    'in_transit',
    'loading',
    'idle',
    'maintenance',
    'out_of_service',
  ]),
  depotId: z.string().min(1, 'Select a depot'),
  driverId: z.string().nullable(),
  odometerKm: z.coerce.number().min(0),
  nextServiceKm: z.coerce.number().min(1000),
  nextServiceDate: z.string().min(1, 'Next service date is required'),
  fuelType: z.enum(['Diesel', 'Electric', 'LNG', 'Hybrid']),
});

export type VehiclePayloadValues = z.infer<typeof vehiclePayloadSchema>;

export const driverPayloadSchema = z.object({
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

export const workOrderPayloadSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  title: z.string().min(4, 'Work order title is required'),
  category: z.enum(['Engine', 'Brakes', 'Tires', 'Electrical', 'Preventive', 'Refrigeration']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  scheduledDate: z.string().min(1, 'Select a service date'),
  costUsd: z.coerce.number().min(0),
  vendor: z.string().min(2, 'Vendor / workshop name is required'),
  mechanic: z.string().min(2, 'Mechanic name is required'),
  notes: z.string(),
});

export const fuelLogPayloadSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  driverId: z.string().min(1, 'Select a driver'),
  date: z.string().min(1, 'Date is required'),
  station: z.string().min(2, 'Fuel station name required'),
  city: z.string().min(2, 'City is required'),
  liters: z.coerce.number().min(1).max(2000),
  pricePerLiterUsd: z.coerce.number().min(0.4).max(5),
  odometerKm: z.coerce.number().min(0),
  kmSinceLastFill: z.coerce.number().min(1).max(4000),
});
