import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Permission, User, UserRole } from '@/types';
import {
  hasPermission,
  PERMISSION_TO_SPATIE,
  ROLE_PERMISSIONS,
} from '@/config/permissions';
import { authApi, DEMO_USERS } from '@/api/authApi';
import { registerAuthCallbacks, USE_MOCKS } from '@/api/client';
import { DEMO_ROLES_ENABLED } from '@/config/features';
import { queryClient } from '@/lib/queryClient';

export { DEMO_USERS };

interface AuthState {
  token: string | null;
  user: User | null;
  roles: UserRole[];
  permissions: string[];
  isAuthenticated: boolean;
  isHydrating: boolean;
  login: (email: string, password?: string) => Promise<void>;
  loginAsDemoRole: (role: UserRole) => Promise<void>;
  bootstrapSession: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuth: () => void;
  switchRole: (role: UserRole) => Promise<void>;
  can: (permission: Permission | string) => boolean;
  hasRole: (role: UserRole | UserRole[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: USE_MOCKS ? 'mock-sanctum-token-admin' : null,
      user: USE_MOCKS ? DEMO_USERS.admin : null,
      roles: USE_MOCKS ? ['admin'] : [],
      permissions: USE_MOCKS
        ? ROLE_PERMISSIONS.admin.map((p) => PERMISSION_TO_SPATIE[p])
        : [],
      isAuthenticated: USE_MOCKS,
      isHydrating: !USE_MOCKS,

      login: async (email, password = 'password') => {
        const session = await authApi.login(email, password);
        queryClient.clear();
        set({
          token: session.token,
          user: session.user,
          roles: session.roles,
          permissions: session.permissions,
          isAuthenticated: true,
          isHydrating: false,
        });
      },

      loginAsDemoRole: async (role) => {
        if (!DEMO_ROLES_ENABLED && !USE_MOCKS) {
          throw new Error('Demo role switching is disabled in this environment.');
        }

        const demo = DEMO_USERS[role];
        if (USE_MOCKS) {
          queryClient.clear();
          set({
            token: `mock-sanctum-token-${role}`,
            user: demo,
            roles: [role],
            permissions: ROLE_PERMISSIONS[role].map((p) => PERMISSION_TO_SPATIE[p]),
            isAuthenticated: true,
            isHydrating: false,
          });
          return;
        }

        const session = await authApi.login(demo.email, 'password');
        queryClient.clear();
        set({
          token: session.token,
          user: session.user,
          roles: session.roles,
          permissions: session.permissions,
          isAuthenticated: true,
          isHydrating: false,
        });
      },

      bootstrapSession: async () => {
        const { token } = get();

        if (USE_MOCKS) {
          set((state) => ({
            user: state.user ?? DEMO_USERS.admin,
            roles: state.roles.length > 0 ? state.roles : ['admin'],
            permissions:
              state.permissions.length > 0
                ? state.permissions
                : ROLE_PERMISSIONS.admin.map((p) => PERMISSION_TO_SPATIE[p]),
            isAuthenticated: true,
            isHydrating: false,
          }));
          return;
        }

        if (!token) {
          set({
            user: null,
            roles: [],
            permissions: [],
            isAuthenticated: false,
            isHydrating: false,
          });
          return;
        }

        set({ isHydrating: true });
        try {
          const hydrated = await authApi.me();
          set({
            user: hydrated.user,
            roles: hydrated.roles,
            permissions: hydrated.permissions,
            isAuthenticated: true,
            isHydrating: false,
          });
        } catch {
          get().clearAuth();
          queryClient.clear();
        }
      },

      logout: async () => {
        await authApi.logout();
        get().clearAuth();
        queryClient.clear();
      },

      clearAuth: () => {
        set({
          token: null,
          user: null,
          roles: [],
          permissions: [],
          isAuthenticated: false,
          isHydrating: false,
        });
      },

      switchRole: async (role) => {
        await get().loginAsDemoRole(role);
      },

      can: (permission) => {
        const { user, permissions } = get();
        if (!user) return false;
        return hasPermission(user.role, permission, permissions);
      },

      hasRole: (roleOrRoles) => {
        const { roles, user } = get();
        const activeRoles = roles.length > 0 ? roles : user ? [user.role] : [];
        const targets = Array.isArray(roleOrRoles) ? roleOrRoles : [roleOrRoles];
        return targets.some((r) => activeRoles.includes(r));
      },
    }),
    {
      name: 'haulora-auth',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        roles: state.roles,
        permissions: state.permissions,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && !USE_MOCKS) {
          state.isAuthenticated = Boolean(state.token && state.user);
        }
      },
    },
  ),
);

registerAuthCallbacks({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => useAuthStore.getState().clearAuth(),
});
