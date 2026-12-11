import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  maintenanceApi,
  type CreateWorkOrderInput,
  type MaintenanceScheduleInput,
} from '@/api/maintenance';
import type { WorkOrderStatus } from '@/types';

export const maintenanceKeys = {
  all: ['maintenance'] as const,
  overview: () => [...maintenanceKeys.all, 'overview'] as const,
  schedules: () => [...maintenanceKeys.all, 'schedules'] as const,
  calendar: (from: string, to: string) => [...maintenanceKeys.all, 'calendar', from, to] as const,
};

export function useMaintenanceOverview() {
  return useQuery({
    queryKey: maintenanceKeys.overview(),
    queryFn: () => maintenanceApi.getMaintenanceOverview(),
  });
}

export function useMaintenanceSchedules() {
  return useQuery({
    queryKey: maintenanceKeys.schedules(),
    queryFn: () => maintenanceApi.listSchedules(),
  });
}

export function useMaintenanceCalendar(from: string, to: string) {
  return useQuery({
    queryKey: maintenanceKeys.calendar(from, to),
    queryFn: () => maintenanceApi.getCalendar(from, to),
    placeholderData: keepPreviousData,
  });
}

export function useCreateMaintenanceSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceScheduleInput) => maintenanceApi.createSchedule(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function useUpdateMaintenanceSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<MaintenanceScheduleInput> }) =>
      maintenanceApi.updateSchedule(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function useDeleteMaintenanceSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => maintenanceApi.deleteSchedule(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function useCreateWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkOrderInput) => maintenanceApi.createWorkOrder(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateWorkOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkOrderStatus }) =>
      maintenanceApi.updateOrderStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
    },
  });
}
