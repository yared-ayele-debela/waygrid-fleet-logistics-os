import type { Permission, UserRole } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';

export function useCan(permission: Permission | string): boolean {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);
  const can = useAuthStore((s) => s.can);

  if (!user) return false;
  // Touch permissions in selector so React re-renders if permissions hydrate/change
  void permissions;
  return can(permission);
}

export function useHasRole(role: UserRole | UserRole[]): boolean {
  const hasRole = useAuthStore((s) => s.hasRole);
  const roles = useAuthStore((s) => s.roles);
  void roles;
  return hasRole(role);
}
