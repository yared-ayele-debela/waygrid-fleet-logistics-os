import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/shared';
import type { Vehicle } from '@/types';
import type { CreateWorkOrderInput } from '@/api/maintenance';

const workOrderSchema = z.object({
  vehicleId: z.string().min(1, 'Select a vehicle'),
  title: z.string().min(4, 'Work order title is required'),
  category: z.enum([
    'Engine',
    'Brakes',
    'Tires',
    'Electrical',
    'Preventive',
    'Refrigeration',
  ]),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  scheduledDate: z.string().min(1, 'Select a service date'),
  costUsd: z.coerce.number().min(0),
  vendor: z.string().min(2, 'Vendor / workshop name is required'),
  mechanic: z.string().min(2, 'Mechanic name is required'),
  notes: z.string(),
});

type WorkOrderFormValues = z.infer<typeof workOrderSchema>;

export interface CreateWorkOrderModalProps {
  open: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  submitting: boolean;
  onSubmit: (values: CreateWorkOrderInput) => void;
}

export function CreateWorkOrderModal({
  open,
  onClose,
  vehicles,
  submitting,
  onSubmit,
}: CreateWorkOrderModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WorkOrderFormValues>({
    resolver: zodResolver(workOrderSchema),
    defaultValues: {
      vehicleId: vehicles[0]?.id ?? '',
      title: 'Preventive Inspection & Oil Service',
      category: 'Preventive',
      priority: 'medium',
      scheduledDate: '2026-12-16',
      costUsd: 850,
      vendor: 'Waygrid Certified Workshop',
      mechanic: 'M. Lindner',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      vehicleId: vehicles[0]?.id ?? '',
      title: 'Preventive Inspection & Oil Service',
      category: 'Preventive',
      priority: 'medium',
      scheduledDate: new Date().toISOString().slice(0, 10),
      costUsd: 850,
      vendor: 'Waygrid Certified Workshop',
      mechanic: 'M. Lindner',
      notes: '',
    });
  }, [open, vehicles, reset]);

  const handleCreate = (values: WorkOrderFormValues) => {
    onSubmit(values);
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Maintenance Work Order"
      description="Schedule preventive maintenance or unscheduled repair work."
      footer={
        <>
          <button type="button" onClick={onClose} className="haulora-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="create-wo-form"
            disabled={submitting}
            className="haulora-btn-primary"
          >
            {submitting ? 'Creating...' : 'Create Work Order'}
          </button>
        </>
      }
    >
      <form
        id="create-wo-form"
        onSubmit={handleSubmit(handleCreate)}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Vehicle *</label>
            <select {...register('vehicleId')} className="haulora-input mt-1">
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
            </select>
            {errors.vehicleId && (
              <p className="mt-1 text-xs text-rose-600">{errors.vehicleId.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Work Order Title *</label>
            <input {...register('title')} className="haulora-input mt-1" />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Category</label>
            <select {...register('category')} className="haulora-input mt-1">
              <option value="Preventive">Preventive</option>
              <option value="Brakes">Brakes</option>
              <option value="Engine">Engine</option>
              <option value="Tires">Tires</option>
              <option value="Electrical">Electrical</option>
              <option value="Refrigeration">Refrigeration</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Priority</label>
            <select {...register('priority')} className="haulora-input mt-1">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Scheduled Date *</label>
            <input type="date" {...register('scheduledDate')} className="haulora-input mt-1" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Estimated Cost (USD)</label>
            <input type="number" {...register('costUsd')} className="haulora-input mt-1" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Vendor / Shop *</label>
            <input {...register('vendor')} className="haulora-input mt-1" />
            {errors.vendor && (
              <p className="mt-1 text-xs text-rose-600">{errors.vendor.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Lead Mechanic *</label>
            <input {...register('mechanic')} className="haulora-input mt-1" />
            {errors.mechanic && (
              <p className="mt-1 text-xs text-rose-600">{errors.mechanic.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Diagnostic Notes</label>
            <textarea rows={2} {...register('notes')} className="haulora-input mt-1" />
          </div>
        </div>
      </form>
    </Modal>
  );
}
