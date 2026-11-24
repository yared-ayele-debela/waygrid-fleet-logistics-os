import type { User, UserRole } from '@/types';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { PERMISSION_TO_SPATIE, ROLE_PERMISSIONS } from '@/config/permissions';

export interface AuthSessionPayload {
  token: string;
  user: User;
  roles: UserRole[];
  permissions: string[];
}

export interface ApiUserDto {
  id: number | string;
  publicId?: string;
  name: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  avatar?: string | null;
  locale?: string;
}

export const DEMO_USERS: Record<UserRole, User> = {
  admin: {
    id: 'usr-admin-1',
    name: 'Elena Rostova',
    email: 'admin@haulora.io',
    role: 'admin',
    avatarInitials: 'ER',
    depotId: 'dep-rtm',
    phone: '+31 10 492 8810',
    status: 'active',
  },
  fleet_manager: {
    id: 'usr-fm-1',
    name: 'Henrik Lindqvist',
    email: 'fleet@haulora.io',
    role: 'fleet_manager',
    avatarInitials: 'HL',
    depotId: 'dep-ham',
    phone: '+49 40 773 2190',
    status: 'active',
  },
  dispatcher: {
    id: 'usr-disp-1',
    name: 'Maya Patel',
    email: 'dispatcher@haulora.io',
    role: 'dispatcher',
    avatarInitials: 'MP',
    depotId: 'dep-chi',
    phone: '+1 (312) 555-0194',
    status: 'active',
  },
  driver: {
    id: 'usr-drv-1',
    name: 'Lucas Meyer',
    email: 'driver@haulora.io',
    role: 'driver',
    avatarInitials: 'LM',
    depotId: 'dep-rtm',
    phone: '+31 6 5120 4491',
    status: 'active',
  },
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'HL';
}

function mapApiUser(raw: unknown): { user: User; roles: UserRole[]; permissions: string[] } {
  const dto = toCamelCaseDeep<ApiUserDto>(raw);
  const role: UserRole = dto.role ?? dto.roles?.[0] ?? 'dispatcher';
  const roles: UserRole[] = dto.roles && dto.roles.length > 0 ? dto.roles : [role];
  const permissions: string[] =
    dto.permissions && dto.permissions.length > 0
      ? dto.permissions
      : ROLE_PERMISSIONS[role].map((p) => PERMISSION_TO_SPATIE[p]);

  return {
    user: {
      id: String(dto.publicId ?? dto.id),
      name: dto.name,
      email: dto.email,
      role,
      avatarInitials: initialsFromName(dto.name),
      depotId: 'dep-rtm',
      phone: '',
      status: 'active',
    },
    roles,
    permissions,
  };
}

export const authApi = {
  /** POST /api/v1/auth/login -> stores token -> GET /api/v1/auth/me */
  login: async (
    email: string,
    password: string,
    deviceName = 'haulora-web',
  ): Promise<AuthSessionPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const matched =
          Object.values(DEMO_USERS).find(
            (u) => u.email.toLowerCase() === email.toLowerCase(),
          ) ?? { ...DEMO_USERS.admin, email };
        return {
          token: `mock-sanctum-token-${matched.role}`,
          user: matched,
          roles: [matched.role],
          permissions: ROLE_PERMISSIONS[matched.role].map((p) => PERMISSION_TO_SPATIE[p]),
        };
      });
    }

    const loginRes = await apiClient.post<LaravelEnvelope<{ token: string; user: unknown }>>(
      '/auth/login',
      { email, password, device_name: deviceName },
    );

    const token = loginRes.data.data.token;

    // Immediately verify & hydrate roles/permissions via GET /auth/me with the fresh token
    const meRes = await apiClient.get<LaravelEnvelope<unknown>>('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });

    const hydrated = mapApiUser(meRes.data.data);

    return {
      token,
      user: hydrated.user,
      roles: hydrated.roles,
      permissions: hydrated.permissions,
    };
  },

  /** GET /api/v1/auth/me */
  me: async (): Promise<{ user: User; roles: UserRole[]; permissions: string[] }> => {
    if (USE_MOCKS) {
      return mockRequest(() => ({
        user: DEMO_USERS.admin,
        roles: ['admin'],
        permissions: ROLE_PERMISSIONS.admin.map((p) => PERMISSION_TO_SPATIE[p]),
      }));
    }

    const res = await apiClient.get<LaravelEnvelope<unknown>>('/auth/me');
    return mapApiUser(res.data.data);
  },

  /** POST /api/v1/auth/logout */
  logout: async (): Promise<void> => {
    if (USE_MOCKS) {
      await mockRequest(() => null, { delayMs: 80 });
      return;
    }

    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Token may already be expired; clear client session regardless.
    }
  },

  /** POST /api/v1/auth/forgot-password */
  forgotPassword: async (email: string): Promise<{ message: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => ({
        message: 'We have emailed your password reset link.',
      }));
    }

    const res = await apiClient.post<LaravelEnvelope<{ message: string }>>(
      '/auth/forgot-password',
      { email },
    );
    return res.data.data;
  },

  /** POST /api/v1/auth/reset-password */
  resetPassword: async (payload: {
    token: string;
    email: string;
    password: string;
    passwordConfirmation: string;
  }): Promise<{ message: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => ({ message: 'Your password has been reset.' }));
    }

    const res = await apiClient.post<LaravelEnvelope<{ message: string }>>(
      '/auth/reset-password',
      {
        token: payload.token,
        email: payload.email,
        password: payload.password,
        password_confirmation: payload.passwordConfirmation,
      },
    );
    return res.data.data;
  },
};
