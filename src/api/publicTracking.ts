import type {
  PublicTrackingPayload,
  ShipmentNotificationChannel,
  ShipmentNotificationEvent,
  ShipmentNotificationLog,
  ShipmentNotificationSubscription,
  ShipmentStop,
  ShipmentStopStatus,
  ShipmentStopType,
  ShipmentTrackingLink,
  ShipmentTrackingPortalOverview,
} from '@/types';
import {
  API_BASE_URL,
  apiClient,
  mockRequest,
  publicApiClient,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';

export interface CreateStopInput {
  sequence?: number;
  type: ShipmentStopType;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  lat?: number | null;
  lng?: number | null;
  status?: ShipmentStopStatus;
  plannedArrivalAt?: string | null;
  plannedDepartureAt?: string | null;
  notes?: string;
}

export interface UpdateStopInput {
  sequence?: number;
  type?: ShipmentStopType;
  name?: string;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  status?: ShipmentStopStatus;
  notes?: string | null;
}

export interface CreateNotificationSubscriptionInput {
  channel: ShipmentNotificationChannel;
  recipient: string;
  recipientName?: string;
  webhookSecret?: string;
  events: ShipmentNotificationEvent[];
  enabled?: boolean;
}

export interface UpdateNotificationSubscriptionInput {
  recipientName?: string | null;
  webhookSecret?: string | null;
  events?: ShipmentNotificationEvent[];
  enabled?: boolean;
}

export interface PublicSubscribeInput {
  channel: 'email' | 'sms';
  recipient: string;
  recipientName?: string;
  events: ShipmentNotificationEvent[];
}

export interface CustomerPortalListItem {
  id: string;
  publicId: string;
  token: string;
  shareUrl: string;
  isActive: boolean;
  isAccessible: boolean;
  allowDocuments: boolean;
  viewCount: number;
  lastViewedAt: string | null;
  expiresAt: string | null;
  shipment: {
    id: string;
    publicId: string;
    reference: string;
    customerName: string | null;
    status: string;
    progressPercent: number;
    originCity: string | null;
    destinationCity: string | null;
    vehiclePlate: string | null;
    scheduledEnd: string | null;
    hasPod: boolean;
    subscriptionsCount: number;
    stopsCount: number;
  } | null;
}

export interface CustomerPortalsIndexResponse {
  summary: {
    activeLinks: number;
    totalViews: number;
    activeSubscriptions: number;
    notificationsSent: number;
    notificationsFailed: number;
  };
  portals: CustomerPortalListItem[];
  meta: {
    currentPage: number;
    lastPage: number;
    perPage: number;
    total: number;
  };
  recentLogs: Array<{
    id: string;
    publicId: string;
    shipmentId: string;
    shipmentReference: string | null;
    customerName: string | null;
    event: string;
    channel: ShipmentNotificationChannel;
    recipient: string;
    status: 'queued' | 'sent' | 'failed';
    responseCode: number | null;
    responseBody: string | null;
    sentAt: string | null;
    createdAt: string | null;
  }>;
}

function mapTrackingLink(raw: Record<string, unknown>): ShipmentTrackingLink {
  const c = toCamelCaseDeep<ShipmentTrackingLink>(raw);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    ...c,
    id: String(c.id),
    shipmentId: String(c.shipmentId),
    shareUrl: origin ? `${origin}/track/${c.token}` : c.shareUrl,
  };
}

function mapStop(raw: Record<string, unknown>): ShipmentStop {
  const c = toCamelCaseDeep<ShipmentStop>(raw);
  return {
    ...c,
    id: String(c.id),
    shipmentId: c.shipmentId ? String(c.shipmentId) : undefined,
    locationId: c.locationId ? String(c.locationId) : null,
  };
}

function mapSubscription(raw: Record<string, unknown>): ShipmentNotificationSubscription {
  const c = toCamelCaseDeep<ShipmentNotificationSubscription>(raw);
  return {
    ...c,
    id: String(c.id),
    shipmentId: String(c.shipmentId),
  };
}

function mapLog(raw: Record<string, unknown>): ShipmentNotificationLog {
  const c = toCamelCaseDeep<ShipmentNotificationLog>(raw);
  return {
    ...c,
    id: String(c.id),
    shipmentId: String(c.shipmentId),
    subscriptionId: c.subscriptionId ? String(c.subscriptionId) : null,
  };
}

export const publicTrackingApi = {
  /** Public unauthenticated: GET /api/v1/public/track/:token */
  getPublicTracking: async (token: string): Promise<PublicTrackingPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments[0];
        if (!shipment || token === 'invalid') {
          throw new ApiError('This tracking link is invalid or expired.', 404, 'TRACKING_LINK_NOT_FOUND');
        }
        return {
          token,
          carrier: { companyName: 'Waygrid Logistics', distanceUnit: 'km', weightUnit: 'kg' },
          shipment: {
            reference: shipment.reference,
            customerName: shipment.customer,
            status: shipment.status,
            progressPercent: shipment.progressPct,
            distanceKm: shipment.distanceKm,
            remainingKm: Math.round(shipment.distanceKm * (1 - shipment.progressPct / 100)),
            scheduledStart: shipment.scheduledDeparture,
            scheduledEnd: shipment.estimatedArrival,
            actualStart: shipment.scheduledDeparture,
            actualEnd: shipment.actualArrival,
            eta: shipment.estimatedArrival,
            etaStatus: shipment.status === 'delayed' ? 'delayed' : shipment.status === 'delivered' ? 'delivered' : 'on_time',
            origin: { ...shipment.origin, name: `${shipment.origin.city} Hub`, region: shipment.region },
            destination: { ...shipment.destination, name: `${shipment.destination.city} Dock`, region: shipment.region },
            vehicle: shipment.vehiclePlate
              ? { plate: shipment.vehiclePlate, make: 'Volvo', model: 'FH16', type: 'Semi-Truck' }
              : null,
            driverDisplayName: shipment.driverName,
            totalWeightKg: shipment.weightKg,
            totalPallets: shipment.freightUnits.length * 2,
            freightUnitsCount: shipment.freightUnits.length,
          },
          liveLocation: {
            lat: (shipment.origin.lat + shipment.destination.lat) / 2,
            lng: (shipment.origin.lng + shipment.destination.lng) / 2,
            speedKmh: 76,
            heading: 95,
            recordedAt: new Date().toISOString(),
            isLive: true,
          },
          routePoints: [],
          stops: [
            {
              publicId: 'mock-1',
              sequence: 1,
              type: 'pickup',
              name: `${shipment.origin.city} Hub`,
              address: shipment.origin.address,
              city: shipment.origin.city,
              country: shipment.origin.country,
              lat: shipment.origin.lat,
              lng: shipment.origin.lng,
              status: 'completed',
              plannedArrivalAt: shipment.scheduledDeparture,
              plannedDepartureAt: shipment.scheduledDeparture,
              actualArrivalAt: shipment.scheduledDeparture,
              actualDepartureAt: shipment.scheduledDeparture,
              notes: 'Loaded & sealed',
            },
            {
              publicId: 'mock-2',
              sequence: 2,
              type: 'delivery',
              name: `${shipment.destination.city} Dock`,
              address: shipment.destination.address,
              city: shipment.destination.city,
              country: shipment.destination.country,
              lat: shipment.destination.lat,
              lng: shipment.destination.lng,
              status: shipment.status === 'delivered' ? 'completed' : 'approaching',
              plannedArrivalAt: shipment.estimatedArrival,
              plannedDepartureAt: shipment.estimatedArrival,
              actualArrivalAt: shipment.actualArrival,
              actualDepartureAt: shipment.actualArrival,
              notes: 'Consignee dock',
            },
          ],
          freightUnits: shipment.freightUnits.map((u) => ({
            reference: u.code,
            description: u.name,
            weightKg: u.weightKg,
            pallets: 2,
            fragile: u.fragile,
            temperatureControlled: u.temperatureControlled,
            priority: u.priority,
          })),
          timeline: shipment.timeline.map((t) => ({
            id: t.id,
            event: t.status,
            description: t.note,
            status: t.status,
            occurredAt: t.timestamp,
          })),
          documents: {
            allowed: true,
            bolPdfUrl: `${API_BASE_URL}/public/track/${token}/documents/bol`,
            podPdfUrl: shipment.podSignedBy ? `${API_BASE_URL}/public/track/${token}/documents/pod` : null,
            files: [],
          },
          proofOfDelivery: shipment.podSignedBy
            ? {
                signedBy: shipment.podSignedBy,
                deliveredAt: shipment.podSignedAt,
                notes: shipment.podNotes ?? null,
                signatureUrl: shipment.podSignatureUrl ?? null,
                photoUrl: shipment.podPhotoUrl ?? null,
              }
            : null,
          trackingLink: {
            expiresAt: null,
            allowDocuments: true,
            refreshedAt: new Date().toISOString(),
          },
        };
      });
    }

    const res = await publicApiClient.get<LaravelEnvelope<unknown>>(
      `/public/track/${encodeURIComponent(token)}`,
    );
    return toCamelCaseDeep<PublicTrackingPayload>(res.data.data);
  },

  /** Public unauthenticated: POST /api/v1/public/track/:token/subscribe */
  subscribePublicAlerts: async (
    token: string,
    input: PublicSubscribeInput,
  ): Promise<ShipmentNotificationSubscription> => {
    if (USE_MOCKS) {
      return mockRequest(() => ({
        id: `sub-${Date.now()}`,
        publicId: `sub-${Date.now()}`,
        shipmentId: '1',
        channel: input.channel,
        recipient: input.recipient,
        recipientName: input.recipientName ?? null,
        hasWebhookSecret: false,
        events: input.events,
        enabled: true,
        createdAt: new Date().toISOString(),
      }));
    }

    const res = await publicApiClient.post<LaravelEnvelope<Record<string, unknown>>>(
      `/public/track/${encodeURIComponent(token)}/subscribe`,
      {
        channel: input.channel,
        recipient: input.recipient,
        recipient_name: input.recipientName || null,
        events: input.events,
      },
    );
    return mapSubscription(res.data.data);
  },

  /** Helper to build direct public BOL/POD URLs */
  getPublicDocumentUrl: (url: string, inline = false): string => {
    if (!inline) return url;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}inline=1`;
  },

  /** Authenticated dispatcher: GET /api/v1/tracking-portals */
  listCustomerPortals: async (params: {
    q?: string;
    status?: string;
    page?: number;
    perPage?: number;
  } = {}): Promise<CustomerPortalsIndexResponse> => {
    const res = await apiClient.get<LaravelEnvelope<unknown>>('/tracking-portals', {
      params: {
        ...(params.q?.trim() ? { q: params.q.trim() } : {}),
        ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
        page: params.page ?? 1,
        per_page: params.perPage ?? 12,
      },
    });
    const parsed = toCamelCaseDeep<CustomerPortalsIndexResponse>(res.data.data);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return {
      ...parsed,
      portals: (parsed.portals ?? []).map((p) => ({
        ...p,
        id: String(p.id),
        shareUrl: origin ? `${origin}/track/${p.token}` : p.shareUrl,
        shipment: p.shipment ? { ...p.shipment, id: String(p.shipment.id) } : null,
      })),
      recentLogs: (parsed.recentLogs ?? []).map((l) => ({
        ...l,
        id: String(l.id),
        shipmentId: String(l.shipmentId),
      })),
    };
  },

  /** Authenticated dispatcher: GET /api/v1/shipments/:id/tracking-portal */
  getPortalOverview: async (shipmentId: string): Promise<ShipmentTrackingPortalOverview> => {
    const res = await apiClient.get<
      LaravelEnvelope<{
        tracking_link: Record<string, unknown> | null;
        stops: Array<Record<string, unknown>>;
        subscriptions: Array<Record<string, unknown>>;
        notification_logs: Array<Record<string, unknown>>;
      }>
    >(`/shipments/${shipmentId}/tracking-portal`);

    const data = res.data.data;
    return {
      trackingLink: data.tracking_link ? mapTrackingLink(data.tracking_link) : null,
      stops: (data.stops ?? []).map(mapStop),
      subscriptions: (data.subscriptions ?? []).map(mapSubscription),
      notificationLogs: (data.notification_logs ?? []).map(mapLog),
    };
  },

  /** Authenticated dispatcher: POST /api/v1/shipments/:id/tracking-link */
  createOrRotateLink: async (
    shipmentId: string,
    options: { rotate?: boolean; expiresInDays?: number; allowDocuments?: boolean } = {},
  ): Promise<ShipmentTrackingLink> => {
    const res = await apiClient.post<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/tracking-link`,
      {
        rotate: options.rotate ?? false,
        expires_in_days: options.expiresInDays,
        allow_documents: options.allowDocuments ?? true,
      },
    );
    return mapTrackingLink(res.data.data);
  },

  /** Authenticated dispatcher: PATCH /api/v1/shipments/:id/tracking-link */
  updateLink: async (
    shipmentId: string,
    data: { isActive?: boolean; allowDocuments?: boolean; expiresInDays?: number | null },
  ): Promise<ShipmentTrackingLink> => {
    const res = await apiClient.patch<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/tracking-link`,
      {
        ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
        ...(data.allowDocuments !== undefined ? { allow_documents: data.allowDocuments } : {}),
        ...(data.expiresInDays !== undefined ? { expires_in_days: data.expiresInDays } : {}),
      },
    );
    return mapTrackingLink(res.data.data);
  },

  /** Authenticated dispatcher: DELETE /api/v1/shipments/:id/tracking-link */
  revokeLink: async (shipmentId: string): Promise<void> => {
    await apiClient.delete(`/shipments/${shipmentId}/tracking-link`);
  },

  /** Authenticated dispatcher: POST /api/v1/shipments/:id/stops */
  createStop: async (shipmentId: string, input: CreateStopInput): Promise<ShipmentStop> => {
    const res = await apiClient.post<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/stops`,
      {
        sequence: input.sequence,
        type: input.type,
        name: input.name,
        address: input.address || null,
        city: input.city || null,
        country: input.country || null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        status: input.status ?? 'pending',
        planned_arrival_at: input.plannedArrivalAt || null,
        planned_departure_at: input.plannedDepartureAt || null,
        notes: input.notes || null,
      },
    );
    return mapStop(res.data.data);
  },

  /** Authenticated dispatcher: PATCH /api/v1/shipments/:id/stops/:stopId */
  updateStop: async (
    shipmentId: string,
    stopId: string,
    input: UpdateStopInput,
  ): Promise<ShipmentStop> => {
    const res = await apiClient.patch<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/stops/${stopId}`,
      input,
    );
    return mapStop(res.data.data);
  },

  /** Authenticated dispatcher: DELETE /api/v1/shipments/:id/stops/:stopId */
  deleteStop: async (shipmentId: string, stopId: string): Promise<void> => {
    await apiClient.delete(`/shipments/${shipmentId}/stops/${stopId}`);
  },

  /** Authenticated dispatcher: POST /api/v1/shipments/:id/notifications */
  createSubscription: async (
    shipmentId: string,
    input: CreateNotificationSubscriptionInput,
  ): Promise<ShipmentNotificationSubscription> => {
    const res = await apiClient.post<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/notifications`,
      {
        channel: input.channel,
        recipient: input.recipient,
        recipient_name: input.recipientName || null,
        webhook_secret: input.webhookSecret || null,
        events: input.events,
        enabled: input.enabled ?? true,
      },
    );
    return mapSubscription(res.data.data);
  },

  /** Authenticated dispatcher: PATCH /api/v1/shipments/:id/notifications/:subscriptionId */
  updateSubscription: async (
    shipmentId: string,
    subscriptionId: string,
    input: UpdateNotificationSubscriptionInput,
  ): Promise<ShipmentNotificationSubscription> => {
    const res = await apiClient.patch<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/notifications/${subscriptionId}`,
      {
        ...(input.recipientName !== undefined ? { recipient_name: input.recipientName } : {}),
        ...(input.webhookSecret !== undefined ? { webhook_secret: input.webhookSecret } : {}),
        ...(input.events !== undefined ? { events: input.events } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      },
    );
    return mapSubscription(res.data.data);
  },

  /** Authenticated dispatcher: DELETE /api/v1/shipments/:id/notifications/:subscriptionId */
  deleteSubscription: async (shipmentId: string, subscriptionId: string): Promise<void> => {
    await apiClient.delete(`/shipments/${shipmentId}/notifications/${subscriptionId}`);
  },

  /** Authenticated dispatcher: POST /api/v1/shipments/:id/notifications/:subscriptionId/test */
  testSubscription: async (
    shipmentId: string,
    subscriptionId: string,
  ): Promise<ShipmentNotificationLog> => {
    const res = await apiClient.post<LaravelEnvelope<Record<string, unknown>>>(
      `/shipments/${shipmentId}/notifications/${subscriptionId}/test`,
    );
    return mapLog(res.data.data);
  },
};
