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
  type PaginatedResult,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';

export interface ShipmentDocumentUploadInput extends Omit<ShipmentDocument, 'id'> {
  file?: File;
}

export interface SignPodInput {
  signedBy: string;
  signatureFile?: File | null;
  photoFile?: File | null;
  notes?: string;
}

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
    publicId: raw.publicId,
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
        hasFile: Boolean(d.hasFile),
        fileUrl: d.fileUrl ?? null,
        downloadUrl: d.downloadUrl ?? null,
      })),
      ...(raw.proofOfDelivery
        ? [
            {
              id: `pod-${raw.proofOfDelivery.id}`,
              name: `Signed POD ${raw.reference}.pdf`,
              type: 'POD' as const,
              uploadedAt: raw.proofOfDelivery.deliveredAt,
              sizeKb: 260,
              hasFile: false,
              fileUrl: raw.proofOfDelivery.signatureUrl ?? null,
              downloadUrl: null,
            },
          ]
        : []),
    ],
    podSignedBy: raw.proofOfDelivery?.signedBy ?? null,
    podSignedAt: raw.proofOfDelivery?.deliveredAt ?? null,
    podSignatureUrl: raw.proofOfDelivery?.signatureUrl ?? null,
    podPhotoUrl: raw.proofOfDelivery?.photoUrl ?? null,
    podNotes: raw.proofOfDelivery?.notes ?? null,
    trackingToken: raw.trackingLink?.isAccessible ? raw.trackingLink.token : null,
    trackingViewCount: raw.trackingLink?.viewCount ?? 0,
    notes: raw.notes ?? '',
  };
}

function mapShipmentSortKeyToLaravel(sort?: string): string | undefined {
  if (!sort) return undefined;
  const desc = sort.startsWith('-');
  const raw = sort.replace(/^[-+]/, '');
  const map: Record<string, string> = {
    reference: 'reference',
    status: 'status',
    weightKg: 'freight_units_sum_weight_kg',
    estimatedArrival: 'scheduled_end',
    revenueUsd: 'revenue',
    distanceKm: 'distance_km',
  };
  const col = map[raw] ?? raw;
  return desc ? `-${col}` : col;
}

export const shipmentsApi = {
  /** GET /api/v1/shipments?filter[status]=&filter[region]=&sort=&page=&per_page=&q= */
  listPaginated: async (params: ListQueryParams = {}): Promise<PaginatedResult<Shipment>> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const q = (params.q ?? '').trim().toLowerCase();
        const statusFilter = params.filter?.status;
        const regionFilter = params.filter?.region;

        let items = mockDb.shipments.filter((s) => {
          if (statusFilter && statusFilter !== 'all' && s.status !== statusFilter) return false;
          if (regionFilter && regionFilter !== 'all' && s.region !== regionFilter) return false;
          if (q) {
            const hay = `${s.reference} ${s.customer} ${s.origin.city} ${s.destination.city} ${s.vehiclePlate ?? ''} ${s.driverName ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (params.sort) {
          const desc = params.sort.startsWith('-');
          const key = params.sort.replace(/^[-+]/, '') as keyof Shipment;
          items = [...items].sort((a, b) => {
            const av = a[key] ?? '';
            const bv = b[key] ?? '';
            const cmp =
              typeof av === 'number' && typeof bv === 'number'
                ? av - bv
                : String(av).localeCompare(String(bv), undefined, { numeric: true });
            return desc ? -cmp : cmp;
          });
        }

        const page = params.page ?? 1;
        const perPage = params.perPage ?? 12;
        const total = items.length;
        const lastPage = Math.max(1, Math.ceil(total / perPage));
        const start = (page - 1) * perPage;
        const pageItems = items.slice(start, start + perPage);

        return {
          data: pageItems,
          meta: {
            currentPage: page,
            lastPage,
            perPage,
            total,
            from: total === 0 ? null : start + 1,
            to: total === 0 ? null : Math.min(start + perPage, total),
          },
          links: { first: null, last: null, prev: null, next: null },
        };
      });
    }

    const query = buildQueryParams({
      ...params,
      sort: mapShipmentSortKeyToLaravel(params.sort),
    });

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/shipments', { params: query });
    const rawItems = toCamelCaseDeep<ApiShipment[]>(res.data.data ?? []);
    const meta = toCamelCaseDeep<{
      currentPage?: number;
      lastPage?: number;
      perPage?: number;
      total?: number;
      from?: number | null;
      to?: number | null;
    }>(res.data.meta ?? {});

    return {
      data: rawItems.map((s) => mapApiShipment(s)),
      meta: {
        currentPage: meta.currentPage ?? params.page ?? 1,
        lastPage: meta.lastPage ?? 1,
        perPage: meta.perPage ?? params.perPage ?? 12,
        total: meta.total ?? rawItems.length,
        from: meta.from ?? null,
        to: meta.to ?? null,
      },
      links: {
        first: res.data.links?.first ?? null,
        last: res.data.links?.last ?? null,
        prev: res.data.links?.prev ?? null,
        next: res.data.links?.next ?? null,
      },
    };
  },

  /** GET /api/v1/shipments?filter[status]=&sort=&page=&q= */
  listShipments: async (params: ListQueryParams = {}): Promise<Shipment[]> => {
    const result = await shipmentsApi.listPaginated({ page: 1, perPage: 100, ...params });
    return result.data;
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

  /** POST /api/v1/shipments/:id/proof-of-delivery (multipart/form-data with signature + photo) */
  signPod: async (id: string, input: SignPodInput | string): Promise<Shipment> => {
    const payload: SignPodInput =
      typeof input === 'string' ? { signedBy: input } : input;

    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments.find((s) => s.id === id);
        if (!shipment) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        shipment.podSignedBy = payload.signedBy;
        shipment.podSignedAt = new Date().toISOString();
        shipment.podSignatureUrl = payload.signatureFile
          ? URL.createObjectURL(payload.signatureFile)
          : null;
        shipment.podPhotoUrl = payload.photoFile
          ? URL.createObjectURL(payload.photoFile)
          : null;
        shipment.podNotes = payload.notes ?? null;
        shipment.status = 'delivered';
        shipment.progressPct = 100;
        return shipment;
      });
    }

    const formData = new FormData();
    formData.append('signed_by', payload.signedBy);
    formData.append('delivered_at', new Date().toISOString());
    if (payload.notes?.trim()) {
      formData.append('notes', payload.notes.trim());
    }
    if (payload.signatureFile) {
      formData.append('signature', payload.signatureFile, payload.signatureFile.name);
    }
    if (payload.photoFile) {
      formData.append('photo', payload.photoFile, payload.photoFile.name);
    }

    await apiClient.post(`/shipments/${id}/proof-of-delivery`, formData);
    return shipmentsApi.getShipmentById(id);
  },

  /** POST /api/v1/shipments/:id/documents (multipart/form-data when File provided) */
  addDocument: async (
    id: string,
    doc: ShipmentDocumentUploadInput,
  ): Promise<ShipmentDocument> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const shipment = mockDb.shipments.find((s) => s.id === id);
        if (!shipment) throw new ApiError(`Shipment "${id}" not found.`, 404, 'NOT_FOUND');
        const objectUrl = doc.file ? URL.createObjectURL(doc.file) : null;
        const created: ShipmentDocument = {
          id: `sdoc-${Date.now().toString(36)}`,
          name: doc.name,
          type: doc.type,
          uploadedAt: doc.uploadedAt,
          sizeKb: doc.sizeKb,
          hasFile: Boolean(doc.file),
          fileUrl: objectUrl,
          downloadUrl: objectUrl,
        };
        shipment.documents.unshift(created);
        return created;
      });
    }

    const formData = new FormData();
    formData.append('name', doc.name);
    formData.append('type', doc.type);
    formData.append('size_kb', String(doc.sizeKb));
    if (doc.file) {
      formData.append('file', doc.file, doc.file.name);
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(
      `/shipments/${id}/documents`,
      formData,
    );
    const created = toCamelCaseDeep<{
      id: number;
      name: string;
      type: string;
      sizeKb: number;
      uploadedAt: string;
      hasFile?: boolean;
      fileUrl?: string | null;
      downloadUrl?: string | null;
    }>(res.data.data);

    return {
      id: String(created.id),
      name: created.name,
      type: (['BOL', 'POD', 'Customs', 'Invoice', 'Packing List'].includes(created.type)
        ? created.type
        : 'Customs') as ShipmentDocument['type'],
      uploadedAt: created.uploadedAt,
      sizeKb: created.sizeKb,
      hasFile: Boolean(created.hasFile),
      fileUrl: created.fileUrl ?? null,
      downloadUrl: created.downloadUrl ?? null,
    };
  },

  /** GET /api/v1/shipments/:id/documents/:documentId/download */
  downloadDocument: async (
    shipmentId: string,
    documentId: string,
    fileName: string,
    options: { inline?: boolean; fallbackUrl?: string | null } = {},
  ): Promise<void> => {
    if (USE_MOCKS) {
      if (!options.fallbackUrl) {
        throw new ApiError('No stored file is attached to this document.', 404, 'FILE_NOT_FOUND');
      }
      if (options.inline) {
        window.open(options.fallbackUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const link = document.createElement('a');
      link.href = options.fallbackUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }

    const res = await apiClient.get<Blob>(
      `/shipments/${shipmentId}/documents/${documentId}/download`,
      {
        params: options.inline ? { inline: 1 } : undefined,
        responseType: 'blob',
      },
    );

    const blobUrl = URL.createObjectURL(res.data);
    if (options.inline) {
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      return;
    }

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  },
};
