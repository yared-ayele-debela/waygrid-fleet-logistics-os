<?php

namespace Database\Seeders;

use App\Enums\PermissionName;
use App\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (PermissionName::values() as $permission) {
            Permission::firstOrCreate([
                'name' => $permission,
                'guard_name' => 'web',
            ]);
        }

        $rolePermissions = [
            UserRole::Admin->value => PermissionName::values(),

            UserRole::FleetManager->value => [
                PermissionName::DashboardView->value,
                PermissionName::VehiclesView->value,
                PermissionName::VehiclesManage->value,
                PermissionName::DriversView->value,
                PermissionName::DriversManage->value,
                PermissionName::ShipmentsView->value,
                PermissionName::LoadPlansView->value,
                PermissionName::TrackingView->value,
                PermissionName::GeofencesManage->value,
                PermissionName::MaintenanceView->value,
                PermissionName::MaintenanceManage->value,
                PermissionName::FuelView->value,
                PermissionName::FuelManage->value,
                PermissionName::ReportsView->value,
                PermissionName::ReportsExport->value,
            ],

            UserRole::Dispatcher->value => [
                PermissionName::DashboardView->value,
                PermissionName::VehiclesView->value,
                PermissionName::DriversView->value,
                PermissionName::ShipmentsView->value,
                PermissionName::ShipmentsManage->value,
                PermissionName::LoadPlansView->value,
                PermissionName::LoadPlansManage->value,
                PermissionName::DispatchView->value,
                PermissionName::DispatchManage->value,
                PermissionName::TrackingView->value,
                PermissionName::ReportsView->value,
            ],

            UserRole::Driver->value => [
                PermissionName::DashboardView->value,
                PermissionName::ShipmentsView->value,
                PermissionName::TrackingView->value,
                PermissionName::FuelView->value,
                PermissionName::FuelManage->value,
            ],
        ];

        foreach ($rolePermissions as $roleName => $permissions) {
            $role = Role::firstOrCreate([
                'name' => $roleName,
                'guard_name' => 'web',
            ]);
            $role->syncPermissions($permissions);
        }
    }
}
