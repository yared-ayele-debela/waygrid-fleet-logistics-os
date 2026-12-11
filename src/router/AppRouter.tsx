import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { LandingPage } from '@/pages/LandingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { FleetPage } from '@/pages/FleetPage';
import { VehicleDetailPage } from '@/pages/VehicleDetailPage';
import { DriversPage } from '@/pages/DriversPage';
import { DriverDetailPage } from '@/pages/DriverDetailPage';
import { TransportationsPage } from '@/pages/TransportationsPage';
import { ShipmentDetailPage } from '@/pages/ShipmentDetailPage';
import { TrucksManagementPage } from '@/pages/TrucksManagementPage';
import { LoadPlanningPage } from '@/pages/LoadPlanningPage';
import { DispatchPage } from '@/pages/DispatchPage';
import { TrackingPage } from '@/pages/TrackingPage';
import { MaintenancePage } from '@/pages/MaintenancePage';
import { FuelPage } from '@/pages/FuelPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { LoginPage } from '@/pages/LoginPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { PublicTrackingPage } from '@/pages/PublicTrackingPage';
import { PublicTrackLookupPage } from '@/pages/PublicTrackLookupPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Marketing Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Public Customer Tracking Portal (no login required) */}
        <Route path="/track" element={<PublicTrackLookupPage />} />
        <Route path="/track/:token" element={<PublicTrackingPage />} />

        {/* Public Auth Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Authenticated Application Workspace (/app) + Legacy Deep-Link Aliases */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/app"
            element={
              <ProtectedRoute permission="dashboard:view">
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/fleet"
            element={
              <ProtectedRoute permission="fleet:view">
                <FleetPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/fleet/:id"
            element={
              <ProtectedRoute permission="fleet:view">
                <VehicleDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/drivers"
            element={
              <ProtectedRoute permission="drivers:view">
                <DriversPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/drivers/:id"
            element={
              <ProtectedRoute permission="drivers:view">
                <DriverDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/transportations"
            element={
              <ProtectedRoute permission="transportations:view">
                <TransportationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/transportations/:id"
            element={
              <ProtectedRoute permission="transportations:view">
                <ShipmentDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/customer-portals"
            element={<Navigate to="/app/tracking?tab=portals" replace />}
          />
          <Route
            path="/app/trucks"
            element={
              <ProtectedRoute permission="trucks:view">
                <TrucksManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/load-planning"
            element={
              <ProtectedRoute permission="load_planning:view">
                <LoadPlanningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/dispatch"
            element={
              <ProtectedRoute permission="dispatch:view">
                <DispatchPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/tracking"
            element={
              <ProtectedRoute permission="tracking:view">
                <TrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/maintenance"
            element={
              <ProtectedRoute permission="maintenance:view">
                <MaintenancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/fuel"
            element={
              <ProtectedRoute permission="fuel:view">
                <FuelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/reports"
            element={
              <ProtectedRoute permission="reports:view">
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/settings"
            element={
              <ProtectedRoute permission="settings:view">
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Top-level module routes preserved for direct internal navigation */}
          <Route
            path="/fleet"
            element={
              <ProtectedRoute permission="fleet:view">
                <FleetPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fleet/:id"
            element={
              <ProtectedRoute permission="fleet:view">
                <VehicleDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/drivers"
            element={
              <ProtectedRoute permission="drivers:view">
                <DriversPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/drivers/:id"
            element={
              <ProtectedRoute permission="drivers:view">
                <DriverDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/transportations"
            element={
              <ProtectedRoute permission="transportations:view">
                <TransportationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/transportations/:id"
            element={
              <ProtectedRoute permission="transportations:view">
                <ShipmentDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer-portals"
            element={<Navigate to="/tracking?tab=portals" replace />}
          />
          <Route
            path="/trucks"
            element={
              <ProtectedRoute permission="trucks:view">
                <TrucksManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/load-planning"
            element={
              <ProtectedRoute permission="load_planning:view">
                <LoadPlanningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dispatch"
            element={
              <ProtectedRoute permission="dispatch:view">
                <DispatchPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tracking"
            element={
              <ProtectedRoute permission="tracking:view">
                <TrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/maintenance"
            element={
              <ProtectedRoute permission="maintenance:view">
                <MaintenancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fuel"
            element={
              <ProtectedRoute permission="fuel:view">
                <FuelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute permission="reports:view">
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute permission="settings:view">
                <SettingsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
