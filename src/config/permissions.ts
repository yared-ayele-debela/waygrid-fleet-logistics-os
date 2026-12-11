import type { Permission, UserRole } from '@/types';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  dispatcher: 'Dispatcher',
  driver: 'Driver',
  fleet_manager: 'Fleet Manager',
};

/**
 * Maps frontend colon-delimited permission identifiers to Laravel Spatie
 * dot-delimited permission names returned by GET /api/v1/auth/me.
 */
export const PERMISSION_TO_SPATIE: Record<Permission, string> = {
  'dashboard:view': 'dashboard.view',
  'fleet:view': 'vehicles.view',
  'fleet:write': 'vehicles.manage',
  'fleet:delete': 'vehicles.delete',
  'drivers:view': 'drivers.view',
  'drivers:write': 'drivers.manage',
  'transportations:view': 'shipments.view',
  'transportations:write': 'shipments.manage',
  'trucks:view': 'load_plans.view',
  'load_planning:view': 'load_plans.view',
  'load_planning:write': 'load_plans.manage',
  'dispatch:view': 'dispatch.view',
  'dispatch:assign': 'dispatch.manage',
  'tracking:view': 'tracking.view',
  'geofences:manage': 'geofences.manage',
  'maintenance:view': 'maintenance.view',
  'maintenance:write': 'maintenance.manage',
  'fuel:view': 'fuel.view',
  'fuel:write': 'fuel.manage',
  'reports:view': 'reports.view',
  'reports:export': 'reports.export',
  'settings:view': 'settings.view',
  'settings:write': 'settings.manage',
};

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'dashboard:view',
    'fleet:view',
    'fleet:write',
    'fleet:delete',
    'drivers:view',
    'drivers:write',
    'transportations:view',
    'transportations:write',
    'trucks:view',
    'load_planning:view',
    'load_planning:write',
    'dispatch:view',
    'dispatch:assign',
    'tracking:view',
    'geofences:manage',
    'maintenance:view',
    'maintenance:write',
    'fuel:view',
    'fuel:write',
    'reports:view',
    'reports:export',
    'settings:view',
    'settings:write',
  ],
  fleet_manager: [
    'dashboard:view',
    'fleet:view',
    'fleet:write',
    'drivers:view',
    'drivers:write',
    'transportations:view',
    'trucks:view',
    'load_planning:view',
    'tracking:view',
    'geofences:manage',
    'maintenance:view',
    'maintenance:write',
    'fuel:view',
    'fuel:write',
    'reports:view',
    'reports:export',
  ],
  dispatcher: [
    'dashboard:view',
    'fleet:view',
    'drivers:view',
    'transportations:view',
    'transportations:write',
    'trucks:view',
    'load_planning:view',
    'load_planning:write',
    'dispatch:view',
    'dispatch:assign',
    'tracking:view',
    'reports:view',
  ],
  driver: [
    'dashboard:view',
    'transportations:view',
    'tracking:view',
    'fuel:view',
    'fuel:write',
  ],
};

export function normalizeSpatiePermission(permission: string): string {
  return (PERMISSION_TO_SPATIE as Record<string, string>)[permission] ?? permission;
}

export function hasPermission(
  role: UserRole,
  permission: Permission | string,
  grantedPermissions: string[] = [],
): boolean {
  if (grantedPermissions.length > 0) {
    const spatieName = normalizeSpatiePermission(permission);
    return (
      grantedPermissions.includes(spatieName) ||
      grantedPermissions.includes(permission)
    );
  }

  const roleList = ROLE_PERMISSIONS[role] ?? [];
  if (roleList.includes(permission as Permission)) {
    return true;
  }

  const spatieSet = new Set(roleList.map((p) => PERMISSION_TO_SPATIE[p]));
  return spatieSet.has(permission);
}

export function canAccessRoute(
  role: UserRole,
  requiredPermission?: Permission | string,
  grantedPermissions: string[] = [],
): boolean {
  if (!requiredPermission) return true;
  return hasPermission(role, requiredPermission, grantedPermissions);
}
