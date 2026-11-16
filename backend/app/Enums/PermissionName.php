<?php

namespace App\Enums;

enum PermissionName: string
{
    case DashboardView = 'dashboard.view';

    case VehiclesView = 'vehicles.view';
    case VehiclesManage = 'vehicles.manage';
    case VehiclesDelete = 'vehicles.delete';

    case DriversView = 'drivers.view';
    case DriversManage = 'drivers.manage';

    case ShipmentsView = 'shipments.view';
    case ShipmentsManage = 'shipments.manage';

    case LoadPlansView = 'load_plans.view';
    case LoadPlansManage = 'load_plans.manage';

    case DispatchView = 'dispatch.view';
    case DispatchManage = 'dispatch.manage';

    case TrackingView = 'tracking.view';
    case GeofencesManage = 'geofences.manage';

    case MaintenanceView = 'maintenance.view';
    case MaintenanceManage = 'maintenance.manage';

    case FuelView = 'fuel.view';
    case FuelManage = 'fuel.manage';

    case ReportsView = 'reports.view';
    case ReportsExport = 'reports.export';

    case SettingsView = 'settings.view';
    case SettingsManage = 'settings.manage';

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
