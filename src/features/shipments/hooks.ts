import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListQueryParams } from '@/api/client';
import {
  shipmentsApi,
  type CreateShipmentInput,
  type ShipmentDocumentUploadInput,
  type SignPodInput,
} from '@/api/shipments';
import type { ShipmentStatus } from '@/types';

export const shipmentKeys = {
  all: ['shipments'] as const,
  list: (params?: ListQueryParams) => [...shipmentKeys.all, 'list', params ?? {}] as const,
  paginated: (params: ListQueryParams) => [...shipmentKeys.all, 'paginated', params] as const,
  detail: (id: string) => [...shipmentKeys.all, 'detail', id] as const,
  freightUnits: (params?: ListQueryParams) => ['freight-units', params ?? {}] as const,
};

export function useShipments(params?: ListQueryParams) {
  return useQuery({
    queryKey: shipmentKeys.list(params),
    queryFn: () => shipmentsApi.listShipments(params),
  });
}

export function useShipmentsPage(params: ListQueryParams) {
  return useQuery({
    queryKey: shipmentKeys.paginated(params),
    queryFn: () => shipmentsApi.listPaginated(params),
    placeholderData: keepPreviousData,
  });
}

export function useShipmentDetail(id: string) {
  return useQuery({
    queryKey: shipmentKeys.detail(id),
    queryFn: () => shipmentsApi.getShipmentById(id),
    enabled: Boolean(id),
  });
}

export function useFreightUnits(params?: ListQueryParams) {
  return useQuery({
    queryKey: shipmentKeys.freightUnits(params),
    queryFn: () => shipmentsApi.listFreightUnits(params),
  });
}

export function useCreateShipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateShipmentInput) => shipmentsApi.createShipment(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dispatch'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateShipmentStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ status, note }: { status: ShipmentStatus; note?: string }) =>
      shipmentsApi.updateStatus(id, status, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dispatch'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useSignShipmentPod(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignPodInput) => shipmentsApi.signPod(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useAddShipmentDocument(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (doc: ShipmentDocumentUploadInput) => shipmentsApi.addDocument(id, doc),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shipmentKeys.detail(id) });
    },
  });
}
