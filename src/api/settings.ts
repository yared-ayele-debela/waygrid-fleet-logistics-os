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
  ApiIntegration,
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
  provider: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  endpointUrl: string | null;
  hasApiKey: boolean;
  apiKeyHint: string | null;
  hasWebhookSecret: boolean;
  webhookSecretHint: string | null;
  settings: {
    channel?: string;
    organizationId?: string;
    syncIntervalMinutes?: number;
  };
  lastSync: string | null;
  lastSyncedAt: string | null;
  lastSyncStatus: 'queued' | 'syncing' | 'success' | 'failed' | null;
  lastSyncMessage: string | null;
  lastSyncRecords: number;
}

export interface UpdateIntegrationInput {
  enabled: boolean;
  endpointUrl?: string | null;
  apiKey?: string;
  webhookSecret?: string;
  clearApiKey?: boolean;
  clearWebhookSecret?: boolean;
  settings?: {
    channel?: string;
    organizationId?: string;
    syncIntervalMinutes?: number;
  };
}

export interface UpdateUserInput {
  name: string;
  email: string;
  role: UserRole;
  password?: string;
  depotId?: string;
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

function mapApiIntegration(raw: ApiIntegration): IntegrationItem {
  return {
    id: raw.provider,
    provider: raw.provider,
    name: raw.name,
    category: raw.category,
    description: raw.description,
    connected: Boolean(raw.enabled),
    endpointUrl: raw.endpointUrl ?? null,
    hasApiKey: Boolean(raw.hasApiKey),
    apiKeyHint: raw.apiKeyHint ?? null,
    hasWebhookSecret: Boolean(raw.hasWebhookSecret),
    webhookSecretHint: raw.webhookSecretHint ?? null,
    settings: {
      channel: typeof raw.settings?.channel === 'string' ? raw.settings.channel : undefined,
      organizationId:
        typeof raw.settings?.organizationId === 'string' ? raw.settings.organizationId : undefined,
      syncIntervalMinutes:
        typeof raw.settings?.syncIntervalMinutes === 'number'
          ? raw.settings.syncIntervalMinutes
          : 30,
    },
    lastSync: raw.lastSyncedAt ?? null,
    lastSyncedAt: raw.lastSyncedAt ?? null,
    lastSyncStatus: raw.lastSyncStatus ?? null,
    lastSyncMessage: raw.lastSyncMessage ?? null,
    lastSyncRecords: Number(raw.lastSyncRecords ?? 0),
  };
}

let mockIntegrations: IntegrationItem[] = INTEGRATION_CATALOG.map((c, idx) => ({
  id: c.key,
  provider: c.key,
  name: c.name,
  category: c.category,
  description: c.description,
  connected: idx < 2,
  endpointUrl: idx < 2 ? `https://api.waygrid-demo.test/hooks/${c.key}` : null,
  hasApiKey: idx < 2,
  apiKeyHint: idx < 2 ? '••••8421' : null,
  hasWebhookSecret: idx === 0,
  webhookSecretHint: idx === 0 ? '••••9102' : null,
  settings:
    c.key === 'slack_webhooks'
      ? { channel: '#fleet-ops', syncIntervalMinutes: 15 }
      : { organizationId: idx < 2 ? 'ORG-EU-01' : '', syncIntervalMinutes: 30 },
  lastSync: idx < 2 ? new Date(Date.now() - 180_000).toISOString() : null,
  lastSyncedAt: idx < 2 ? new Date(Date.now() - 180_000).toISOString() : null,
  lastSyncStatus: idx < 2 ? 'success' : null,
  lastSyncMessage: idx < 2 ? 'Synced 12 records (HTTP 200).' : null,
  lastSyncRecords: idx < 2 ? 12 : 0,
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

    const [compRes, depotsRes, usersRes, rulesRes, integrationsRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>('/settings/company'),
      apiClient.get<LaravelEnvelope<unknown[]>>('/depots', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/users', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/notification-rules', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/integrations'),
    ]);

    const comp = toCamelCaseDeep<ApiCompanySetting>(compRes.data.data);
    const depots = toCamelCaseDeep<ApiDepot[]>(depotsRes.data.data ?? []).map(mapApiDepot);
    const usersRaw = toCamelCaseDeep<ApiAdminUser[]>(usersRes.data.data ?? []);
    const rulesRaw = toCamelCaseDeep<ApiNotificationRule[]>(rulesRes.data.data ?? []);
    const integrationsRaw = toCamelCaseDeep<ApiIntegration[]>(integrationsRes.data.data ?? []);

    // Group backend per-channel notification rows into UI event rows
    const groupedRules = new Map<string, NotificationRule>();
    for (const r of rulesRaw) {
      const existing = groupedRules.get(r.event) ?? {
        id: String(r.id),
        ruleIds: [],
        name: r.event.replace(/\./g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        event: r.event,
        channels: { email: false, sms: false, inApp: false },
        enabled: r.enabled,
      };
      existing.ruleIds = [...(existing.ruleIds ?? []), String(r.id)];
      if (r.channel === 'email') existing.channels.email = r.enabled;
      if (r.channel === 'sms') existing.channels.sms = r.enabled;
      if (r.channel === 'in_app') existing.channels.inApp = r.enabled;
      existing.enabled = existing.enabled || r.enabled;
      groupedRules.set(r.event, existing);
    }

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
      integrations: integrationsRaw.map(mapApiIntegration),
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

  /** PUT /api/v1/depots/:id */
  updateDepot: async (
    depotId: string,
    input: Partial<Omit<Depot, 'id' | 'activeTrucks'>>,
  ): Promise<Depot> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockDb.depots.findIndex((d) => d.id === depotId);
        if (idx === -1) throw new ApiError('Depot not found.', 404, 'NOT_FOUND');
        mockDb.depots[idx] = { ...mockDb.depots[idx], ...input };
        return mockDb.depots[idx];
      });
    }

    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name;
    if (input.code !== undefined) payload.code = input.code.toUpperCase();
    if (input.city !== undefined || input.country !== undefined) {
      payload.address = `${input.city ?? ''}, ${input.country ?? ''}`.replace(/^,\s*|,\s*$/g, '');
    }
    if (input.city !== undefined) payload.city = input.city;
    if (input.country !== undefined) payload.country = input.country;
    if (input.region !== undefined) payload.region = input.region;
    if (input.lat !== undefined) payload.lat = Number(input.lat);
    if (input.lng !== undefined) payload.lng = Number(input.lng);
    if (input.capacityTrucks !== undefined) payload.capacity_trucks = Number(input.capacityTrucks);

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/depots/${depotId}`, payload);
    return mapApiDepot(toCamelCaseDeep<ApiDepot>(res.data.data));
  },

  /** DELETE /api/v1/depots/:id */
  deleteDepot: async (depotId: string): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockDb.depots = mockDb.depots.filter((d) => d.id !== depotId);
        return { deletedId: depotId };
      });
    }

    await apiClient.delete(`/depots/${depotId}`);
    return { deletedId: depotId };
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

  /** PUT /api/v1/users/:id */
  updateUser: async (userId: string, input: UpdateUserInput): Promise<User> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockUsers.findIndex((u) => u.id === userId);
        if (idx === -1) throw new ApiError('User not found.', 404, 'NOT_FOUND');
        const parts = input.name.trim().split(/\s+/);
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : input.name.slice(0, 2).toUpperCase();
        mockUsers[idx] = {
          ...mockUsers[idx],
          name: input.name,
          email: input.email,
          role: input.role,
          depotId: input.depotId ?? mockUsers[idx].depotId,
          avatarInitials: initials,
        };
        return mockUsers[idx];
      });
    }

    const payload: Record<string, unknown> = {
      name: input.name,
      email: input.email,
      role: input.role,
    };
    if (input.password && input.password.trim().length > 0) {
      payload.password = input.password;
    }

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/users/${userId}`, payload);
    const u = toCamelCaseDeep<ApiAdminUser>(res.data.data);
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
      depotId: input.depotId ?? '',
      phone: '',
      status: 'active',
    };
  },

  /** DELETE /api/v1/users/:id */
  deleteUser: async (userId: string): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockUsers = mockUsers.filter((u) => u.id !== userId);
        return { deletedId: userId };
      });
    }

    await apiClient.delete(`/users/${userId}`);
    return { deletedId: userId };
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

  /** DELETE /api/v1/notification-rules/:id (deletes all channel rows for a grouped event rule) */
  deleteNotificationRule: async (rule: NotificationRule): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockDb.notificationRules = mockDb.notificationRules.filter((r) => r.id !== rule.id);
        return { deletedId: rule.id };
      });
    }

    const idsToDelete =
      rule.ruleIds && rule.ruleIds.length > 0 ? rule.ruleIds : [rule.id];

    await Promise.all(idsToDelete.map((id) => apiClient.delete(`/notification-rules/${id}`)));
    return { deletedId: rule.id };
  },

  /** PUT /api/v1/integrations/:provider (persists endpoint + encrypted credentials) */
  updateIntegration: async (
    provider: string,
    input: UpdateIntegrationInput,
  ): Promise<IntegrationItem> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const target = mockIntegrations.find((i) => i.provider === provider);
        if (!target) throw new ApiError('Integration not found.', 404, 'NOT_FOUND');
        if (input.enabled && !input.endpointUrl?.trim()) {
          throw new ApiError(
            'An API or webhook endpoint URL is required to enable this integration.',
            422,
            'INTEGRATION_ENDPOINT_REQUIRED',
            { endpoint_url: ['Provide a valid https:// endpoint URL before enabling.'] },
          );
        }
        target.connected = input.enabled;
        target.endpointUrl = input.endpointUrl?.trim() || null;
        if (input.clearApiKey) {
          target.hasApiKey = false;
          target.apiKeyHint = null;
        } else if (input.apiKey?.trim()) {
          target.hasApiKey = true;
          target.apiKeyHint = `••••${input.apiKey.trim().slice(-4)}`;
        }
        if (input.clearWebhookSecret) {
          target.hasWebhookSecret = false;
          target.webhookSecretHint = null;
        } else if (input.webhookSecret?.trim()) {
          target.hasWebhookSecret = true;
          target.webhookSecretHint = `••••${input.webhookSecret.trim().slice(-4)}`;
        }
        if (input.settings) {
          target.settings = { ...target.settings, ...input.settings };
        }
        return target;
      });
    }

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/integrations/${provider}`, {
      enabled: input.enabled,
      endpoint_url: input.endpointUrl?.trim() || null,
      api_key: input.apiKey?.trim() || undefined,
      webhook_secret: input.webhookSecret?.trim() || undefined,
      clear_api_key: input.clearApiKey ?? false,
      clear_webhook_secret: input.clearWebhookSecret ?? false,
      settings: input.settings
        ? {
            channel: input.settings.channel,
            organization_id: input.settings.organizationId,
            sync_interval_minutes: input.settings.syncIntervalMinutes,
          }
        : undefined,
    });

    return mapApiIntegration(toCamelCaseDeep<ApiIntegration>(res.data.data));
  },

  /** POST /api/v1/integrations/:provider/sync (queues background sync job) */
  syncIntegration: async (provider: string): Promise<IntegrationItem> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const target = mockIntegrations.find((i) => i.provider === provider);
        if (!target) throw new ApiError('Integration not found.', 404, 'NOT_FOUND');
        if (!target.connected || !target.endpointUrl) {
          throw new ApiError(
            'Enable this integration and configure an endpoint URL before syncing.',
            422,
            'INTEGRATION_NOT_CONFIGURED',
          );
        }
        const now = new Date().toISOString();
        target.lastSync = now;
        target.lastSyncedAt = now;
        target.lastSyncStatus = 'success';
        target.lastSyncRecords = 14;
        target.lastSyncMessage = 'Synced 14 records (HTTP 200).';
        return target;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(`/integrations/${provider}/sync`);
    return mapApiIntegration(toCamelCaseDeep<ApiIntegration>(res.data.data));
  },

  /** Legacy toggle helper (disables an integration cleanly) */
  toggleIntegration: async (id: string): Promise<IntegrationItem> => {
    return settingsApi.updateIntegration(id, { enabled: false });
  },
};
