import type { Geofence, RoutePlaybackPoint, Shipment, Vehicle } from '@/types';
import type { ApiGeofence, ApiGpsPosition } from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';

export interface GeofenceInput {
  name: string;
  type: Geofence['type'];
  lat: number;
  lng: number;
  radiusMeters: number;
  color: string;
}

function mapApiGeofence(g: ApiGeofence): Geofence {
  return {
    id: String(g.id),
    name: g.name,
    type: (['depot', 'warehouse', 'restricted', 'customer'].includes(g.type)
      ? g.type
      : 'depot') as Geofence['type'],
    lat: g.centerLat,
    lng: g.centerLng,
    radiusMeters: g.radiusM,
    color: g.color || '#7C3AED',
  };
}

export interface TrackingVehicleItem {
  vehicle: Vehicle;
  activeShipment: Shipment | null;
  etaLabel: string;
  routePositions: Array<[number, number]>;
  playbackPoints: RoutePlaybackPoint[];
}

export interface TrackingPayload {
  vehicles: TrackingVehicleItem[];
  geofences: Geofence[];
}

interface ApiLiveTrackingVehicle {
  vehicleId: number;
  publicId: string;
  plate: string;
  model: string;
  status: string;
  fuelType?: 'diesel' | 'electric' | 'lng' | 'hybrid';
  region?: 'EU' | 'US';
  driverName: string | null;
  lat: number | null;
  lng: number | null;
  speed: number;
  heading: number;
  fuelLevelPct?: number | null;
  engineTempC?: number | null;
  batteryVolts?: number | null;
  tirePressurePsi?: number | null;
  recordedAt: string | null;
  eta: string | null;
  activeShipment: {
    id: number;
    publicId: string;
    reference: string;
    status: string;
    progressPercent: number;
    origin: { city: string | null; lat: number | null; lng: number | null };
    destination: { city: string | null; lat: number | null; lng: number | null };
  } | null;
}

function interpolateRoute(
  start: [number, number],
  end: [number, number],
  steps = 12,
): RoutePlaybackPoint[] {
  const baseTime = Date.now() - steps * 30 * 60 * 1000;
  return Array.from({ length: steps }).map((_, idx) => {
    const t = idx / (steps - 1);
    const lat = Number((start[0] + (end[0] - start[0]) * t).toFixed(4));
    const lng = Number((start[1] + (end[1] - start[1]) * t).toFixed(4));
    return {
      timestamp: new Date(baseTime + idx * 30 * 60 * 1000).toISOString(),
      lat,
      lng,
      speedKmh: idx === 0 || idx === steps - 1 ? 0 : Math.round(74 + Math.sin(idx) * 14),
      status: idx === 0 ? 'Departed Origin' : idx === steps - 1 ? 'Approaching Destination' : 'Cruising',
    };
  });
}

export const trackingApi = {
  /** GET /api/v1/tracking/vehicles + /api/v1/geofences */
  getLiveTracking: async (): Promise<TrackingPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicles: TrackingVehicleItem[] = mockDb.vehicles.map((vehicle) => {
          const activeShipment =
            mockDb.shipments.find(
              (s) =>
                s.vehicleId === vehicle.id &&
                ['in_transit', 'delayed', 'loading'].includes(s.status),
            ) ?? null;

          const start: [number, number] = activeShipment
            ? [activeShipment.origin.lat, activeShipment.origin.lng]
            : [vehicle.telemetry.lat - 0.6, vehicle.telemetry.lng - 0.7];
          const end: [number, number] = activeShipment
            ? [activeShipment.destination.lat, activeShipment.destination.lng]
            : [vehicle.telemetry.lat + 0.5, vehicle.telemetry.lng + 0.6];

          const playbackPoints = interpolateRoute(start, end, 12);
          return {
            vehicle,
            activeShipment,
            etaLabel: activeShipment
              ? new Date(activeShipment.estimatedArrival).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Standby at Depot',
            routePositions: playbackPoints.map((p) => [p.lat, p.lng]),
            playbackPoints,
          };
        });
        return { vehicles, geofences: mockDb.geofences };
      });
    }

    const [vehRes, gfRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown[]>>('/tracking/vehicles'),
      apiClient.get<LaravelEnvelope<unknown[]>>('/geofences', { params: { per_page: 50 } }),
    ]);

    const rawVehicles = toCamelCaseDeep<ApiLiveTrackingVehicle[]>(vehRes.data.data ?? []);
    const rawGeofences = toCamelCaseDeep<ApiGeofence[]>(gfRes.data.data ?? []);

    const vehicles: TrackingVehicleItem[] = rawVehicles.map((item) => {
      const lat = item.lat ?? 51.9244;
      const lng = item.lng ?? 4.4777;
      const start: [number, number] =
        item.activeShipment?.origin?.lat && item.activeShipment?.origin?.lng
          ? [item.activeShipment.origin.lat, item.activeShipment.origin.lng]
          : [lat - 0.4, lng - 0.5];
      const end: [number, number] =
        item.activeShipment?.destination?.lat && item.activeShipment?.destination?.lng
          ? [item.activeShipment.destination.lat, item.activeShipment.destination.lng]
          : [lat, lng];

      const playbackPoints = interpolateRoute(start, end, 12);
      const [make, ...modelRest] = (item.model || 'Volvo FH16').split(' ');

      const vehicle: Vehicle = {
        id: String(item.vehicleId),
        plate: item.plate,
        vin: '',
        make,
        model: modelRest.join(' ') || make,
        year: 2025,
        type: 'Semi-Truck',
        capacityKg: 26000,
        volumeM3: 88,
        status:
          item.status === 'available'
            ? 'active'
            : item.status === 'offline'
              ? 'out_of_service'
              : (item.status as Vehicle['status']),
        driverId: null,
        driverName: item.driverName,
        depotId: '',
        depotName: item.region === 'EU' ? 'EU Corridor' : 'US Corridor',
        odometerKm: 0,
        nextServiceKm: 30000,
        nextServiceDate: new Date().toISOString().slice(0, 10),
        fuelType:
          item.fuelType === 'electric'
            ? 'Electric'
            : item.fuelType === 'lng'
              ? 'LNG'
              : item.fuelType === 'hybrid'
                ? 'Hybrid'
                : 'Diesel',
        region: item.region === 'EU' ? 'EU' : 'US',
        documents: [],
        telemetry: {
          speedKmh: Math.round(item.speed ?? 0),
          fuelLevelPct:
            item.fuelLevelPct != null ? Math.round(item.fuelLevelPct) : 74,
          engineTempC:
            item.engineTempC != null
              ? Math.round(item.engineTempC)
              : (item.speed ?? 0) > 5
                ? 86
                : 36,
          batteryVolts:
            item.batteryVolts != null
              ? Number(item.batteryVolts.toFixed(1))
              : item.fuelType === 'electric'
                ? 398
                : 24.4,
          tirePressurePsi:
            item.tirePressurePsi != null ? Math.round(item.tirePressurePsi) : 105,
          lat,
          lng,
          heading: item.heading ?? 0,
          updatedAt: item.recordedAt ?? new Date().toISOString(),
        },
      };

      const activeShipment: Shipment | null = item.activeShipment
        ? {
            id: String(item.activeShipment.id),
            reference: item.activeShipment.reference,
            customer: '',
            status: (item.activeShipment.status as Shipment['status']) ?? 'in_transit',
            origin: {
              city: item.activeShipment.origin.city ?? 'Origin',
              country: '',
              address: '',
              lat: start[0],
              lng: start[1],
            },
            destination: {
              city: item.activeShipment.destination.city ?? 'Destination',
              country: '',
              address: '',
              lat: end[0],
              lng: end[1],
            },
            region: vehicle.region,
            vehicleId: vehicle.id,
            vehiclePlate: vehicle.plate,
            driverId: null,
            driverName: item.driverName,
            weightKg: 0,
            distanceKm: 0,
            revenueUsd: 0,
            scheduledDeparture: new Date().toISOString(),
            estimatedArrival: item.eta ?? new Date().toISOString(),
            actualArrival: null,
            progressPct: item.activeShipment.progressPercent,
            freightUnits: [],
            timeline: [],
            documents: [],
            podSignedBy: null,
            podSignedAt: null,
            notes: '',
          }
        : null;

      return {
        vehicle,
        activeShipment,
        etaLabel: item.eta
          ? new Date(item.eta).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Standby at Depot',
        routePositions: playbackPoints.map((p) => [p.lat, p.lng]),
        playbackPoints,
      };
    });

    const geofences: Geofence[] = rawGeofences.map(mapApiGeofence);

    return { vehicles, geofences };
  },

  /** POST /api/v1/geofences */
  createGeofence: async (input: GeofenceInput): Promise<Geofence> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const created: Geofence = {
          id: `gf-${Date.now().toString(36)}`,
          name: input.name,
          type: input.type,
          lat: Number(input.lat),
          lng: Number(input.lng),
          radiusMeters: Number(input.radiusMeters),
          color: input.color || '#7C3AED',
        };
        mockDb.geofences.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/geofences', {
      name: input.name,
      type: input.type,
      center_lat: Number(input.lat),
      center_lng: Number(input.lng),
      radius_m: Math.round(Number(input.radiusMeters)),
      color: input.color,
    });
    return mapApiGeofence(toCamelCaseDeep<ApiGeofence>(res.data.data));
  },

  /** PUT /api/v1/geofences/:id */
  updateGeofence: async (id: string, input: Partial<GeofenceInput>): Promise<Geofence> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockDb.geofences.findIndex((g) => g.id === id);
        if (idx === -1) throw new ApiError('Geofence not found.', 404, 'NOT_FOUND');
        mockDb.geofences[idx] = { ...mockDb.geofences[idx], ...input };
        return mockDb.geofences[idx];
      });
    }

    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name;
    if (input.type !== undefined) payload.type = input.type;
    if (input.lat !== undefined) payload.center_lat = Number(input.lat);
    if (input.lng !== undefined) payload.center_lng = Number(input.lng);
    if (input.radiusMeters !== undefined) payload.radius_m = Math.round(Number(input.radiusMeters));
    if (input.color !== undefined) payload.color = input.color;

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/geofences/${id}`, payload);
    return mapApiGeofence(toCamelCaseDeep<ApiGeofence>(res.data.data));
  },

  /** DELETE /api/v1/geofences/:id */
  deleteGeofence: async (id: string): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockDb.geofences = mockDb.geofences.filter((g) => g.id !== id);
        return { deletedId: id };
      });
    }

    await apiClient.delete(`/geofences/${id}`);
    return { deletedId: id };
  },

  /** GET /api/v1/tracking/vehicles/:id/history?from=&to= */
  getVehicleHistory: async (
    vehicleId: string,
    from?: string,
    to?: string,
  ): Promise<RoutePlaybackPoint[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => []);
    }

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>(
      `/tracking/vehicles/${vehicleId}/history`,
      { params: { from, to } },
    );
    const pts = toCamelCaseDeep<ApiGpsPosition[]>(res.data.data ?? []);
    return pts.map((p) => ({
      timestamp: p.recordedAt,
      lat: p.lat,
      lng: p.lng,
      speedKmh: Math.round(p.speed),
      status: p.speed > 5 ? 'Cruising on Corridor' : 'Stopped / Loading',
    }));
  },
};
