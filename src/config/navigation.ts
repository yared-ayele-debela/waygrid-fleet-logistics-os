import type { Permission } from '@/types';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  permission: Permission;
  badge?: string;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/app', permission: 'dashboard:view' },
  { id: 'fleet', label: 'Fleet', path: '/fleet', permission: 'fleet:view' },
  { id: 'drivers', label: 'Drivers', path: '/drivers', permission: 'drivers:view' },
  {
    id: 'transportations',
    label: 'Transportations',
    path: '/transportations',
    permission: 'transportations:view',
  },
  {
    id: 'load-planning',
    label: 'Load Planning',
    path: '/load-planning',
    permission: 'load_planning:view',
  },
  { id: 'dispatch', label: 'Dispatch', path: '/dispatch', permission: 'dispatch:view' },
  { id: 'tracking', label: 'Tracking', path: '/tracking', permission: 'tracking:view' },
  { id: 'maintenance', label: 'Maintenance', path: '/maintenance', permission: 'maintenance:view' },
  { id: 'fuel', label: 'Fuel', path: '/fuel', permission: 'fuel:view' },
  { id: 'reports', label: 'Reports', path: '/reports', permission: 'reports:view' },
  { id: 'settings', label: 'Settings', path: '/settings', permission: 'settings:view' },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  {
    id: 'trucks',
    label: 'Trucks Management',
    path: '/trucks',
    permission: 'trucks:view',
    badge: 'Bay Grid',
  },
];
