import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, DEMO_USERS } from '@/api/authApi';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from './useAuthStore';

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuth();
    localStorage.clear();
  });

  it('authenticates via authApi.login, stores Sanctum session, and clears React Query cache', async () => {
    const clearSpy = vi.spyOn(queryClient, 'clear');
    vi.spyOn(authApi, 'login').mockResolvedValue({
      token: 'sanctum-token-123',
      user: DEMO_USERS.dispatcher,
      roles: ['dispatcher'],
      permissions: ['dashboard.view', 'dispatch.manage', 'load_plans.manage'],
    });

    await useAuthStore.getState().login('dispatch@haulora.io', 'secret-pass');

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.token).toBe('sanctum-token-123');
    expect(state.user?.email).toBe(DEMO_USERS.dispatcher.email);
    expect(state.roles).toEqual(['dispatcher']);
    expect(clearSpy).toHaveBeenCalledTimes(1);

    // Evaluates both Spatie dot-permissions and frontend colon-permissions
    expect(state.can('dispatch.manage')).toBe(true);
    expect(state.can('dispatch:assign')).toBe(true);
    expect(state.can('load_planning:write')).toBe(true);
    expect(state.can('settings:write')).toBe(false);
    expect(state.hasRole('dispatcher')).toBe(true);
    expect(state.hasRole(['admin', 'dispatcher'])).toBe(true);
    expect(state.hasRole('admin')).toBe(false);
  });

  it('hydrates an existing token via authApi.me during bootstrapSession', async () => {
    useAuthStore.setState({
      token: 'existing-token',
      user: null,
      roles: [],
      permissions: [],
      isAuthenticated: false,
      isHydrating: true,
    });

    vi.spyOn(authApi, 'me').mockResolvedValue({
      user: DEMO_USERS.admin,
      roles: ['admin'],
      permissions: ['dashboard.view', 'settings.manage'],
    });

    await useAuthStore.getState().bootstrapSession();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.isHydrating).toBe(false);
    expect(state.user?.role).toBe('admin');
    expect(state.can('settings:write')).toBe(true);
  });

  it('clears auth and query cache if bootstrapSession fails with an expired token', async () => {
    const clearSpy = vi.spyOn(queryClient, 'clear');
    useAuthStore.setState({
      token: 'expired-token',
      user: DEMO_USERS.admin,
      roles: ['admin'],
      permissions: ['settings.manage'],
      isAuthenticated: true,
      isHydrating: false,
    });

    vi.spyOn(authApi, 'me').mockRejectedValue(new Error('Unauthenticated.'));

    await useAuthStore.getState().bootstrapSession();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('revokes session and clears auth state on logout', async () => {
    const logoutSpy = vi.spyOn(authApi, 'logout').mockResolvedValue();
    useAuthStore.setState({
      token: 'active-token',
      user: DEMO_USERS.fleet_manager,
      roles: ['fleet_manager'],
      permissions: ['vehicles.manage'],
      isAuthenticated: true,
      isHydrating: false,
    });

    await useAuthStore.getState().logout();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().token).toBeNull();
  });
});
