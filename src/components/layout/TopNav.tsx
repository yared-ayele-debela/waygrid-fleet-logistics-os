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
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from '@/config/navigation';
import { useAuthStore } from '@/stores/useAuthStore';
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

export function TopNav() {
  const can = useAuthStore((s) => s.can);
  const location = useLocation();

  const visiblePrimary = PRIMARY_NAV_ITEMS.filter((item) => can(item.permission));
  const visibleSecondary = SECONDARY_NAV_ITEMS.filter((item) => can(item.permission));

  return (
    <nav
      aria-label="Primary navigation"
      className="hidden lg:flex items-center justify-between gap-3 border-b border-border/80 px-6 py-2.5"
    >
      <div className="scrollbar-thin flex items-center gap-1 overflow-x-auto rounded-full bg-subtle p-1">
        {visiblePrimary.map((item) => {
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
              className={cn(
                'haulora-pill whitespace-nowrap text-xs xl:text-[13px] px-3 py-1.5',
                isActive ? 'haulora-pill-active' : 'haulora-pill-idle',
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {visibleSecondary.length > 0 && (
        <div className="flex shrink-0 items-center gap-1.5">
          {visibleSecondary.map((item) => {
            const Icon = NAV_ICONS[item.id] ?? LayoutGrid;
            const isActive = location.pathname.startsWith(item.path);
            return (
              <NavLink
                key={item.id}
                to={item.path}
                className={cn(
                  'haulora-pill whitespace-nowrap text-xs px-3 py-1.5 border',
                  isActive
                    ? 'border-brand-600 bg-brand-600 text-white shadow-pill'
                    : 'border-brand-200 bg-brand-50/70 text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300',
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                      isActive
                        ? 'bg-lime-400 text-slate-950'
                        : 'bg-lime-200 text-lime-900 dark:bg-lime-900/60 dark:text-lime-200',
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      )}
    </nav>
  );
}
