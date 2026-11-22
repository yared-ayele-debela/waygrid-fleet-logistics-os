import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, Truck } from 'lucide-react';
import type { Permission, UserRole } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { ROLE_LABELS } from '@/config/permissions';
import { EmptyState } from '@/components/shared/EmptyState';

export interface ProtectedRouteProps {
  children: ReactNode;
  permission?: Permission | string;
  roles?: UserRole[];
}

export function ProtectedRoute({ children, permission, roles }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrating = useAuthStore((s) => s.isHydrating);
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const hasRole = useAuthStore((s) => s.hasRole);
  const location = useLocation();

  if (isHydrating) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="haulora-card flex items-center gap-3 px-6 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white animate-pulse">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Validating Waygrid session...</p>
            <p className="text-xs text-muted">Verifying Sanctum token &amp; role permissions</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const roleDenied = roles && roles.length > 0 && !hasRole(roles);
  const permissionDenied = permission ? !can(permission) : false;

  if (roleDenied || permissionDenied) {
    return (
      <div className="py-12">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Restricted Module"
          description={`Your current role (${ROLE_LABELS[user.role]}) does not have access to this workspace. Switch roles in the top bar or contact an Admin.`}
          action={
            <a href="/" className="haulora-btn-primary">
              Return to Dashboard
            </a>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
