import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Boxes,
  Compass,
  Fuel,
  LayoutDashboard,
  LayoutGrid,
  Route,
  Settings,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { Drawer } from '@/components/shared/Drawer';
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from '@/config/navigation';
import { useUIStore } from '@/stores/useUIStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { ROLE_LABELS } from '@/config/permissions';
import { cn } from '@/lib/cn';

const NAV_ICONS: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  fleet: Truck,
  drivers: Users,
  transportations: Route,
  'load-planning': Boxes,
  dispatch: Compass,
  tracking: Activity,
  maintenance: Wrench,
  fuel: Fuel,
  reports: BarChart3,
  settings: Settings,
  trucks: LayoutGrid,
};

export function MobileSidebar() {
  const open = useUIStore((s) => s.mobileNavOpen);
  const setOpen = useUIStore((s) => s.setMobileNavOpen);
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const location = useLocation();

  const allItems = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS].filter((item) =>
    can(item.permission),
  );

  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      side="left"
      widthClass="max-w-xs"
      title="Waygrid Navigation"
      subtitle={user ? `${user.name} • ${ROLE_LABELS[user.role]}` : undefined}
    >
      <nav aria-label="Mobile navigation" className="space-y-1">
        {allItems.map((item) => {
          const Icon = NAV_ICONS[item.id] ?? LayoutDashboard;
          const isActive =
            item.path === '/app'
              ? location.pathname === '/app'
              : location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/app'}
              onClick={() => setOpen(false)}
              className={cn(
                'flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-600 text-white shadow-pill'
                  : 'text-ink hover:bg-subtle',
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </span>
              {item.badge && (
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                    isActive
                      ? 'bg-lime-400 text-slate-950'
                      : 'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </Drawer>
  );
}
