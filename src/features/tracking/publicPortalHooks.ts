import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  publicTrackingApi,
  type CreateNotificationSubscriptionInput,
  type CreateStopInput,
  type PublicSubscribeInput,
  type UpdateNotificationSubscriptionInput,
  type UpdateStopInput,
} from '@/api/publicTracking';

export const publicTrackingKeys = {
  public: (token: string) => ['public-tracking', token] as const,
  portal: (shipmentId: string) => ['shipments', 'tracking-portal', shipmentId] as const,
  portalsIndex: (params: { q?: string; status?: string; page?: number }) =>
    ['tracking-portals', 'index', params] as const,
};

export function useCustomerPortals(params: { q?: string; status?: string; page?: number }) {
  return useQuery({
    queryKey: publicTrackingKeys.portalsIndex(params),
    queryFn: () => publicTrackingApi.listCustomerPortals(params),
    placeholderData: keepPreviousData,
  });
}

export function usePublicTracking(token: string) {
  return useQuery({
    queryKey: publicTrackingKeys.public(token),
    queryFn: () => publicTrackingApi.getPublicTracking(token),
    enabled: Boolean(token),
    refetchInterval: 15_000,
    retry: false,
  });
}

export function usePublicSubscribeAlerts(token: string) {
  return useMutation({
    mutationFn: (input: PublicSubscribeInput) =>
      publicTrackingApi.subscribePublicAlerts(token, input),
  });
}

export function useShipmentTrackingPortal(shipmentId: string) {
  return useQuery({
    queryKey: publicTrackingKeys.portal(shipmentId),
    queryFn: () => publicTrackingApi.getPortalOverview(shipmentId),
    enabled: Boolean(shipmentId),
  });
}

export function useCreateOrRotateTrackingLink(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (options: { rotate?: boolean; expiresInDays?: number; allowDocuments?: boolean }) =>
      publicTrackingApi.createOrRotateLink(shipmentId, options),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useUpdateTrackingLink(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { isActive?: boolean; allowDocuments?: boolean; expiresInDays?: number | null }) =>
      publicTrackingApi.updateLink(shipmentId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useRevokeTrackingLink(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => publicTrackingApi.revokeLink(shipmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useCreateShipmentStop(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStopInput) => publicTrackingApi.createStop(shipmentId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useUpdateShipmentStop(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ stopId, input }: { stopId: string; input: UpdateStopInput }) =>
      publicTrackingApi.updateStop(shipmentId, stopId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useDeleteShipmentStop(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (stopId: string) => publicTrackingApi.deleteStop(shipmentId, stopId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useCreateNotificationSubscription(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateNotificationSubscriptionInput) =>
      publicTrackingApi.createSubscription(shipmentId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useUpdateNotificationSubscription(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      subscriptionId,
      input,
    }: {
      subscriptionId: string;
      input: UpdateNotificationSubscriptionInput;
    }) => publicTrackingApi.updateSubscription(shipmentId, subscriptionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useDeleteNotificationSubscription(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subscriptionId: string) =>
      publicTrackingApi.deleteSubscription(shipmentId, subscriptionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}

export function useTestNotificationSubscription(shipmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subscriptionId: string) =>
      publicTrackingApi.testSubscription(shipmentId, subscriptionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: publicTrackingKeys.portal(shipmentId) });
    },
  });
}
