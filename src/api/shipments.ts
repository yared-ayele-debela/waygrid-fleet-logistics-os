import type { FreightUnit, Shipment, ShipmentDocument, ShipmentStatus } from '@/types';
import type { ApiFreightUnit, ApiShipment } from '@/types/api';
import {
  apiClient,
  buildQueryParams,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
  type ListQueryParams,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';

export interface CreateShipmentInput {
  customer: string;
  originCity: string;
  originCountry: string;
  originAddress: string;
  destinationCity: string;
  destinationCountry: string;
  destinationAddress: string;
  region: 'EU' | 'US';
  vehicleId: string | null;
  driverId: string | null;
  scheduledDeparture: string;
  estimatedArrival: string;
  notes: string;
  freightUnits: Array<{
    name: string;
    category: FreightUnit['category'];
    weightKg: number;
    volumeM3: number;
    fragile: boolean;
    temperatureControlled: boolean;
    priority: FreightUnit['priority'];
  }>;
}

const COLORS = ['#7C3AED', '#65A30D', '#0EA5E9', '#D97706', '#6D28D9'];

export function mapApiFreightUnit(raw: ApiFreightUnit, idx = 0): FreightUnit {
  return {
    id: String(raw.id),
    code: raw.reference,
    name: raw.description,
    category: raw.temperatureControlled ? 'Cold Box' : 'Pallet',
    weightKg: raw.weightKg,
    volumeM3: Number(((raw.pallets || 1) * 1.8).toFixed(1)),
    dimensionsCm: '120x80x140',
    fragile: raw.fragile,
    temperatureControlled: raw.temperatureControlled,
    priority: raw.priority,
    shipmentId: raw.shipmentId ? String(raw.shipmentId) : undefined,
    bayId: null,
    color: COLORS[idx % COLORS.length],
  };
}

export function mapApiShipment(
  raw: ApiShipment,
  timeline: Shipment['timeline'] = [],
): Shipment {
  const units = (raw.freightUnits ?? []).map((u, idx) => mapApiFreightUnit(u, idx));
  const status: ShipmentStatus = raw.status === 'cancelled' ? 'delayed' : raw.status;

  return {
    id: String(raw.id),
    reference: raw.reference,
    customer: raw.customerName ?? 'Enterprise Customer',
    status,
    origin: {
      city: raw.origin?.city ?? 'Origin',
      country: raw.origin?.country ?? 'US',
      address: raw.origin?.address ?? '',
      lat: raw.origin?.lat ?? 41.8781,
      lng: raw.origin?.lng ?? -87.6298,
    },
    destination: {
      city: raw.destination?.city ?? 'Destination',
      country: raw.destination?.country ?? 'US',
      address: raw.destination?.address ?? '',
      lat: raw.destination?.lat ?? 32.7767,
      lng: raw.destination?.lng ?? -96.797,
    },
    region: raw.origin?.region === 'EU' ? 'EU' : 'US',
    vehicleId: raw.vehicle ? String(raw.vehicle.id) : null,
    vehiclePlate: raw.vehicle?.plate ?? null,
    driverId: raw.driver ? String(raw.driver.id) : null,
    driverName: raw.driver?.name ?? null,
    weightKg:
      raw.totalWeightKg ??
      units.reduce((sum, u) => sum + u.weightKg, 0),
    distanceKm: raw.distanceKm,
    revenueUsd: raw.revenue,
    scheduledDeparture: raw.scheduledStart ?? new Date().toISOString(),
    estimatedArrival: raw.scheduledEnd ?? new Date().toISOString(),
    actualArrival: raw.actualEnd,
    progressPct: raw.progressPercent,
    freightUnits: units,
    freightUnitsCount: raw.freightUnitsCount ?? units.length,
    timeline,
    documents: [
      ...(raw.documents ?? []).map((d) => ({
        id: String(d.id),
        name: d.name,
        type: (['BOL', 'POD', 'Customs', 'Invoice', 'Packing List'].includes(d.type)
          ? d.type
          : 'Customs') as ShipmentDocument['type'],
        uploadedAt: d.uploadedAt,
        sizeKb: d.sizeKb,
      })),
      ...(raw.proofOfDelivery
        ? [
            {
              id: `pod-${raw.proofOfDelivery.id}`,
              name: `Signed POD ${raw.reference}.pdf`,
              type: 'POD' as const,
              uploadedAt: raw.proofOfDelivery.deliveredAt,
              sizeKb: 260,
            },
          ]
        : []),
    ],
    podSignedBy: raw.proofOfDelivery?.signedBy ?? null,
    podSignedAt: raw.proofOfDelivery?.deliveredAt ?? null,
    notes: raw.notes ?? '',
  };
}

export const shipmentsApi = {
  /** GET /api/v1/shipments?filter[status]=&sort=&page=&q= */
  listShipments: async (params: ListQueryParams = {}): Promise<Shipment[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => mockDb.shipments);
    }

    const query = buildQueryParams({ perPage: 100, ...params });
    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/shipments', { params: query });
    return toCamelCaseDeep<ApiShipment[]>(res.data.data ?? []).map((s) => mapApiShipment(s));
  },

  /** GET /api/v1/shipments/:id + /timeline */
  getShipmentById: async (id: string): Promise<Shipment> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const found = mockDb.shipments.find((s) => s.id === id);
        if (!found) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        return found;
      });
    }

    const [shpRes, tlRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>(`/shipments/${id}`),
      apiClient.get<
        LaravelEnvelope<
          Array<{
            id: string | number;
            description: string;
            status: string | null;
            actor: string;
            occurredAt: string;
          }>
        >
      >(`/shipments/${id}/timeline`),
    ]);

    const rawShipment = toCamelCaseDeep<ApiShipment>(shpRes.data.data);
    const rawTimeline = toCamelCaseDeep<
      Array<{
        id: string | number;
        description: string;
        status: string | null;
        actor: string;
        occurredAt: string;
      }>
    >(tlRes.data.data ?? []);

    const timeline: Shipment['timeline'] = rawTimeline.map((evt) => ({
      id: String(evt.id),
      timestamp: evt.occurredAt,
      status: (evt.status as ShipmentStatus) ?? (rawShipment.status === 'cancelled' ? 'delayed' : rawShipment.status),
      location: evt.actor,
      note: evt.description,
    }));

    return mapApiShipment(rawShipment, timeline);
  },

  /** GET /api/v1/freight-units */
  listFreightUnits: async (params: ListQueryParams = {}): Promise<FreightUnit[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => mockDb.shipments.flatMap((s) => s.freightUnits));
    }

    const query = buildQueryParams({ perPage: 100, ...params });
    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/freight-units', {
      params: query,
    });
    return toCamelCaseDeep<ApiFreightUnit[]>(res.data.data ?? []).map(mapApiFreightUnit);
  },

  /** POST /api/v1/shipments */
  createShipment: async (input: CreateShipmentInput): Promise<Shipment> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const id = `shp-${Date.now().toString(36)}`;
        const reference = `HL-${9100 + mockDb.shipments.length}`;
        const vehicle = input.vehicleId
          ? mockDb.vehicles.find((v) => v.id === input.vehicleId) ?? null
          : null;
        const driver = input.driverId
          ? mockDb.drivers.find((d) => d.id === input.driverId) ?? null
          : null;
        const units: FreightUnit[] = input.freightUnits.map((u, idx) => ({
          id: `fu-${id}-${idx + 1}`,
          code: `FU-${5000 + idx}`,
          name: u.name,
          category: u.category,
          weightKg: u.weightKg,
          volumeM3: u.volumeM3,
          dimensionsCm: '120x80x140',
          fragile: u.fragile,
          temperatureControlled: u.temperatureControlled,
          priority: u.priority,
          shipmentId: id,
          bayId: null,
          color: COLORS[idx % COLORS.length],
        }));
        const created: Shipment = {
          id,
          reference,
          customer: input.customer,
          status: vehicle && driver ? 'scheduled' : 'queued',
          origin: { city: input.originCity, country: input.originCountry, address: input.originAddress, lat: 51.92, lng: 4.47 },
          destination: { city: input.destinationCity, country: input.destinationCountry, address: input.destinationAddress, lat: 52.52, lng: 13.4 },
          region: input.region,
          vehicleId: vehicle?.id ?? null,
          vehiclePlate: vehicle?.plate ?? null,
          driverId: driver?.id ?? null,
          driverName: driver?.name ?? null,
          weightKg: units.reduce((s, u) => s + u.weightKg, 0),
          distanceKm: 750,
          revenueUsd: 2800,
          scheduledDeparture: new Date(input.scheduledDeparture).toISOString(),
          estimatedArrival: new Date(input.estimatedArrival).toISOString(),
          actualArrival: null,
          progressPct: 0,
          freightUnits: units,
          timeline: [],
          documents: [],
          podSignedBy: null,
          podSignedAt: null,
          notes: input.notes,
        };
        mockDb.shipments.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/shipments', {
      origin_city: input.originCity,
      origin_country: input.originCountry,
      origin_address: input.originAddress,
      destination_city: input.destinationCity,
      destination_country: input.destinationCountry,
      destination_address: input.destinationAddress,
      region: input.region,
      customer_name: input.customer,
      vehicle_id: input.vehicleId ? Number(input.vehicleId) : null,
      driver_id: input.driverId ? Number(input.driverId) : null,
      scheduled_start: new Date(input.scheduledDeparture).toISOString(),
      scheduled_end: new Date(input.estimatedArrival).toISOString(),
      notes: input.notes,
      freight_units: input.freightUnits.map((u) => ({
        description: u.name,
        weight_kg: u.weightKg,
        pallets: Math.max(1, Math.round(u.volumeM3 / 1.8)),
        route_code: `${input.originCity.slice(0, 3).toUpperCase()}-${input.destinationCity.slice(0, 3).toUpperCase()}`,
        fragile: u.fragile,
        temperature_controlled: u.temperatureControlled,
        priority: u.priority,
      })),
    });

    return mapApiShipment(toCamelCaseDeep<ApiShipment>(res.data.data));
  },

  /** PATCH /api/v1/shipments/:id/status */
  updateStatus: async (
    id: string,
    status: ShipmentStatus,
    note?: string,
  ): Promise<Shipment> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments.find((s) => s.id === id);
        if (!shipment) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        shipment.status = status;
        return shipment;
      });
    }

    const res = await apiClient.patch<LaravelEnvelope<unknown>>(`/shipments/${id}/status`, {
      status,
      note,
    });
    return mapApiShipment(toCamelCaseDeep<ApiShipment>(res.data.data));
  },

  /** POST /api/v1/shipments/:id/proof-of-delivery */
  signPod: async (id: string, signedBy: string): Promise<Shipment> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments.find((s) => s.id === id);
        if (!shipment) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        shipment.podSignedBy = signedBy;
        shipment.podSignedAt = new Date().toISOString();
        shipment.status = 'delivered';
        shipment.progressPct = 100;
        return shipment;
      });
    }

    await apiClient.post(`/shipments/${id}/proof-of-delivery`, {
      signed_by: signedBy,
      delivered_at: new Date().toISOString(),
    });
    return shipmentsApi.getShipmentById(id);
  },

  /** POST /api/v1/shipments/:id/documents */
  addDocument: async (
    id: string,
    doc: Omit<ShipmentDocument, 'id'>,
  ): Promise<ShipmentDocument> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments.find((s) => s.id === id);
        if (!shipment) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        const created: ShipmentDocument = { ...doc, id: `sdoc-${Date.now().toString(36)}` };
        shipment.documents.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(`/shipments/${id}/documents`, {
      name: doc.name,
      type: doc.type,
      size_kb: doc.sizeKb,
    });
    const created = toCamelCaseDeep<{
      id: number;
      name: string;
      type: string;
      sizeKb: number;
      uploadedAt: string;
    }>(res.data.data);

    return {
      id: String(created.id),
      name: created.name,
      type: (['BOL', 'POD', 'Customs', 'Invoice', 'Packing List'].includes(created.type)
        ? created.type
        : 'Customs') as ShipmentDocument['type'],
      uploadedAt: created.uploadedAt,
      sizeKb: created.sizeKb,
    };
  },
};
