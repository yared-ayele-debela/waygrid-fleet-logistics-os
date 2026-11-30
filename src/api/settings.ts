import type {
  CompanySettings,
  Depot,
  NotificationRule,
  User,
  UserRole,
} from '@/types';
import type {
  ApiAdminUser,
  ApiCompanySetting,
  ApiDepot,
  ApiNotificationRule,
} from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';
import { DEMO_USERS } from './authApi';
import { mapApiDepot } from './vehicles';

export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  lastSync: string | null;
}

export interface SettingsPayload {
  company: CompanySettings;
  depots: Depot[];
  users: User[];
  notificationRules: NotificationRule[];
  integrations: IntegrationItem[];
}

let mockUsers: User[] = Object.values(DEMO_USERS);

const INTEGRATION_CATALOG: Array<{
  key: string;
  name: string;
  category: string;
  description: string;
}> = [
  { key: 'samsara_eld', name: 'Samsara Telematics & ELD', category: 'GPS & HOS', description: 'Real-time OBD-II diagnostics, GPS telemetry, and automated HOS logs.' },
  { key: 'sap_tm', name: 'SAP S/4HANA TM', category: 'ERP & Billing', description: 'Two-way freight order synchronization, invoicing, and GL cost centers.' },
  { key: 'wex_fuel_cards', name: 'WEX & DKV Fuel Cards', category: 'Fuel & Tolls', description: 'Automatic fuel transaction ingestion with odometer anomaly detection.' },
  { key: 'customs_edi', name: 'EU ICS2 / US CBP EDI', category: 'Customs & Compliance', description: 'Automated cross-border manifest pre-filing and clearance status webhooks.' },
  { key: 'slack_webhooks', name: 'Slack Operations Webhooks', category: 'Alerts & Dispatch', description: 'Route critical delay, overload, and CDL expiry alerts to ops channels.' },
];

let mockIntegrations: IntegrationItem[] = INTEGRATION_CATALOG.map((c, idx) => ({
  id: c.key,
  name: c.name,
  category: c.category,
  description: c.description,
  connected: idx < 3,
  lastSync: idx < 3 ? '2 mins ago' : null,
}));

export const settingsApi = {
  /** GET /settings/company + /depots + /users + /notification-rules */
  getSettings: async (): Promise<SettingsPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => ({
        company: mockDb.companySettings,
        depots: mockDb.depots,
        users: mockUsers,
        notificationRules: mockDb.notificationRules,
        integrations: mockIntegrations,
      }));
    }

    const [compRes, depotsRes, usersRes, rulesRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>('/settings/company'),
      apiClient.get<LaravelEnvelope<unknown[]>>('/depots', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/users', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/notification-rules', { params: { per_page: 100 } }),
    ]);

    const comp = toCamelCaseDeep<ApiCompanySetting>(compRes.data.data);
    const depots = toCamelCaseDeep<ApiDepot[]>(depotsRes.data.data ?? []).map(mapApiDepot);
    const usersRaw = toCamelCaseDeep<ApiAdminUser[]>(usersRes.data.data ?? []);
    const rulesRaw = toCamelCaseDeep<ApiNotificationRule[]>(rulesRes.data.data ?? []);

    // Group backend per-channel notification rows into UI event rows
    const groupedRules = new Map<string, NotificationRule>();
    for (const r of rulesRaw) {
      const existing = groupedRules.get(r.event) ?? {
        id: String(r.id),
        name: r.event.replace(/\./g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        event: r.event,
        channels: { email: false, sms: false, inApp: false },
        enabled: r.enabled,
      };
      if (r.channel === 'email') existing.channels.email = r.enabled;
      if (r.channel === 'sms') existing.channels.sms = r.enabled;
      if (r.channel === 'in_app') existing.channels.inApp = r.enabled;
      existing.enabled = existing.enabled || r.enabled;
      groupedRules.set(r.event, existing);
    }

    const integrationsMap = comp.integrations ?? {};

    return {
      company: {
        companyName: comp.companyName,
        legalEntity: comp.legalEntity,
        taxId: comp.taxId,
        hqAddress: comp.hqAddress,
        timezone: comp.timezone,
        defaultCurrency: comp.currency,
        distanceUnit: comp.distanceUnit,
        weightUnit: comp.weightUnit,
      },
      depots,
      users: usersRaw.map((u) => {
        const parts = u.name.trim().split(/\s+/);
        return {
          id: String(u.id),
          name: u.name,
          email: u.email,
          role: u.role,
          avatarInitials:
            parts.length >= 2
              ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
              : u.name.slice(0, 2).toUpperCase(),
          depotId: depots[0]?.id ?? '',
          phone: '',
          status: 'active',
        };
      }),
      notificationRules: Array.from(groupedRules.values()),
      integrations: INTEGRATION_CATALOG.map((item) => ({
        id: item.key,
        name: item.name,
        category: item.category,
        description: item.description,
        connected: Boolean(integrationsMap[item.key]),
        lastSync: integrationsMap[item.key] ? 'Synced live' : null,
      })),
    };
  },

  /** PUT /api/v1/settings/company */
  updateCompany: async (company: CompanySettings): Promise<CompanySettings> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockDb.companySettings = company;
        return company;
      });
    }

    await apiClient.put('/settings/company', {
      company_name: company.companyName,
      legal_entity: company.legalEntity,
      tax_id: company.taxId,
      hq_address: company.hqAddress,
      timezone: company.timezone,
      currency: company.defaultCurrency,
      distance_unit: company.distanceUnit,
      weight_unit: company.weightUnit,
    });
    return company;
  },

  /** POST /api/v1/depots */
  addDepot: async (input: Omit<Depot, 'id' | 'activeTrucks'>): Promise<Depot> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const created: Depot = { ...input, id: `dep-${Date.now().toString(36)}`, activeTrucks: 0 };
        mockDb.depots.push(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/depots', {
      name: input.name,
      code: input.code,
      address: `${input.city}, ${input.country}`,
      city: input.city,
      country: input.country,
      region: input.region,
      lat: input.lat,
      lng: input.lng,
      capacity_trucks: input.capacityTrucks,
    });
    return mapApiDepot(toCamelCaseDeep<ApiDepot>(res.data.data));
  },

  /** PUT /api/v1/users/:id/role */
  updateUserRole: async (userId: string, role: UserRole): Promise<User> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const target = mockUsers.find((u) => u.id === userId);
        if (!target) throw new ApiError('User not found.', 404, 'NOT_FOUND');
        target.role = role;
        return target;
      });
    }

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/users/${userId}/role`, { role });
    const u = toCamelCaseDeep<ApiAdminUser>(res.data.data);
    return {
      id: String(u.id),
      name: u.name,
      email: u.email,
      role: u.role,
      avatarInitials: u.name.slice(0, 2).toUpperCase(),
      depotId: '',
      phone: '',
      status: 'active',
    };
  },

  /** POST /api/v1/users */
  inviteUser: async (input: {
    name: string;
    email: string;
    role: UserRole;
    depotId: string;
  }): Promise<User> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const created: User = {
          id: `usr-${Date.now().toString(36)}`,
          name: input.name,
          email: input.email,
          role: input.role,
          avatarInitials: input.name.slice(0, 2).toUpperCase(),
          depotId: input.depotId,
          phone: '',
          status: 'invited',
        };
        mockUsers = [created, ...mockUsers];
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/users', {
      name: input.name,
      email: input.email,
      password: 'password',
      role: input.role,
    });
    const u = toCamelCaseDeep<ApiAdminUser>(res.data.data);
    return {
      id: String(u.id),
      name: u.name,
      email: u.email,
      role: u.role,
      avatarInitials: u.name.slice(0, 2).toUpperCase(),
      depotId: input.depotId,
      phone: '',
      status: 'active',
    };
  },

  /** Upsert notification channels via POST /api/v1/notification-rules or update single row */
  updateNotificationRule: async (
    ruleId: string,
    patch: Partial<NotificationRule>,
  ): Promise<NotificationRule> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const rule = mockDb.notificationRules.find((r) => r.id === ruleId);
        if (!rule) throw new ApiError('Rule not found.', 404, 'NOT_FOUND');
        Object.assign(rule, patch);
        return rule;
      });
    }

    if (patch.event && patch.channels) {
      const channelEntries: Array<['email' | 'sms' | 'in_app', boolean]> = [
        ['email', Boolean(patch.channels.email)],
        ['sms', Boolean(patch.channels.sms)],
        ['in_app', Boolean(patch.channels.inApp)],
      ];
      await Promise.all(
        channelEntries.map(([channel, isEnabled]) =>
          apiClient.post('/notification-rules', {
            event: patch.event,
            channel,
            enabled: patch.enabled === false ? false : isEnabled,
          }),
        ),
      );
    } else if (patch.event && patch.enabled !== undefined) {
      await Promise.all(
        (['email', 'sms', 'in_app'] as const).map((channel) =>
          apiClient.post('/notification-rules', {
            event: patch.event,
            channel,
            enabled: patch.enabled,
          }),
        ),
      );
    } else {
      await apiClient.put(`/notification-rules/${ruleId}`, {
        enabled: patch.enabled ?? true,
      });
    }

    return {
      id: ruleId,
      name: patch.name ?? '',
      event: patch.event ?? '',
      channels: patch.channels ?? { email: true, sms: false, inApp: true },
      enabled: patch.enabled ?? true,
    };
  },

  /** PUT /api/v1/settings/company (toggles integration key) */
  toggleIntegration: async (id: string): Promise<IntegrationItem> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const target = mockIntegrations.find((i) => i.id === id);
        if (!target) throw new ApiError('Integration not found.', 404, 'NOT_FOUND');
        target.connected = !target.connected;
        target.lastSync = target.connected ? 'Just now' : null;
        return target;
      });
    }

    const current = await apiClient.get<LaravelEnvelope<unknown>>('/settings/company');
    const comp = toCamelCaseDeep<ApiCompanySetting>(current.data.data);
    const nextMap = { ...(comp.integrations ?? {}), [id]: !comp.integrations?.[id] };
    await apiClient.put('/settings/company', { integrations: nextMap });

    const meta = INTEGRATION_CATALOG.find((c) => c.key === id);
    return {
      id,
      name: meta?.name ?? id,
      category: meta?.category ?? 'Integration',
      description: meta?.description ?? '',
      connected: Boolean(nextMap[id]),
      lastSync: nextMap[id] ? 'Just now' : null,
    };
  },
};
