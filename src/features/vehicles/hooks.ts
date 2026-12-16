import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListQueryParams } from '@/api/client';
import {
  vehiclesApi,
  type VehicleDocumentUploadInput,
  type VehicleInput,
} from '@/api/vehicles';
import { useCan } from '@/hooks/useCan';

export const vehicleKeys = {
  all: ['vehicles'] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  list: (params: ListQueryParams) => [...vehicleKeys.lists(), params] as const,
  allList: () => [...vehicleKeys.all, 'all'] as const,
  detail: (id: string) => [...vehicleKeys.all, 'detail', id] as const,
  depots: () => ['depots'] as const,
};

export function useVehicles(params: ListQueryParams) {
  return useQuery({
    queryKey: vehicleKeys.list(params),
    queryFn: () => vehiclesApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useAllVehicles(enabled = true) {
  const canViewVehicles = useCan('vehicles.view');
  return useQuery({
    queryKey: vehicleKeys.allList(),
    queryFn: () => vehiclesApi.listAll(),
    enabled: canViewVehicles && enabled,
  });
}

export function useDepots() {
  return useQuery({
    queryKey: vehicleKeys.depots(),
    queryFn: () => vehiclesApi.listDepots(),
    staleTime: 60_000,
  });
}

export function useVehicleDetail(id: string) {
  return useQuery({
    queryKey: vehicleKeys.detail(id),
    queryFn: () => vehiclesApi.getDetail(id),
    enabled: Boolean(id),
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: VehicleInput) => vehiclesApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<VehicleInput> }) =>
      vehiclesApi.update(id, input),
    onSuccess: (_updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => vehiclesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUploadVehicleDocument(vehicleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (doc: VehicleDocumentUploadInput) =>
      vehiclesApi.addDocument(vehicleId, doc),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(vehicleId) });
    },
  });
}
