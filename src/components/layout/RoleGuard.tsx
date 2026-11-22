import type { ReactNode } from 'react';
import type { Permission, UserRole } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';

export interface RoleGuardProps {
  permission?: Permission | string;
  roles?: UserRole[];
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Hides UI elements (buttons, panels, nav items) when the authenticated user
 * lacks the required Spatie role or permission.
 */
export function RoleGuard({
  permission,
  roles,
  fallback = null,
  children,
}: RoleGuardProps) {
  const can = useAuthStore((s) => s.can);
  const hasRole = useAuthStore((s) => s.hasRole);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!isAuthenticated) {
    return <>{fallback}</>;
  }

  if (roles && roles.length > 0 && !hasRole(roles)) {
    return <>{fallback}</>;
  }

  if (permission && !can(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
