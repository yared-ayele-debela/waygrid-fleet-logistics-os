<?php

namespace App\Console\Commands;

use App\Enums\AlertSeverity;
use App\Events\AlertCreated;
use App\Models\Alert;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\MaintenanceSchedule;
use App\Models\VehicleDocument;
use App\Services\FuelService;
use Illuminate\Console\Command;

class RunFleetComplianceChecksCommand extends Command
{
    protected $signature = 'haulora:run-compliance-checks';

    protected $description = 'Daily scan for expiring vehicle documents, driver licenses, due maintenance, and fuel burn anomalies.';

    public function handle(FuelService $fuelService): int
    {
        $createdAlerts = 0;

        // 1. Vehicle documents expiring within 30 days
        $docWarningDays = (int) config('haulora.compliance.document_expiry_warning_days', 30);
        $expiringDocs = VehicleDocument::with('vehicle')
            ->expiringWithin($docWarningDays)
            ->get();

        foreach ($expiringDocs as $doc) {
            $message = "Document {$doc->type} for {$doc->vehicle?->plate} expires on {$doc->expires_at?->toDateString()}.";
            if ($this->createAlertOnce('document_expiry', $message, $doc->vehicle_id, null, null, $doc->expires_at?->isPast() ? AlertSeverity::Critical : AlertSeverity::Warning)) {
                $createdAlerts++;
            }
        }

        // 2. Driver licenses expiring within 30 days or already expired
        $licWarningDays = (int) config('haulora.compliance.license_expiry_warning_days', 30);
        $expiringDrivers = Driver::with('user')
            ->licenseExpiringWithin($licWarningDays)
            ->get();

        foreach ($expiringDrivers as $driver) {
            $expired = ! $driver->isLicenseValid();
            $message = $expired
                ? "Driver {$driver->user?->name}'s license ({$driver->license_number}) is expired."
                : "Driver {$driver->user?->name}'s license ({$driver->license_number}) expires on {$driver->license_expires_at?->toDateString()}.";

            if ($this->createAlertOnce('license_expiry', $message, null, null, $driver->id, $expired ? AlertSeverity::Critical : AlertSeverity::Warning)) {
                $createdAlerts++;
            }
        }

        // 3. Maintenance due by km or date
        $schedules = MaintenanceSchedule::with('vehicle')->get();
        foreach ($schedules as $schedule) {
            $vehicle = $schedule->vehicle;
            if (! $vehicle) {
                continue;
            }

            $kmDue = ($schedule->next_due_km - $vehicle->odometer_km) <= 1500;
            $dateDue = $schedule->next_due_at && $schedule->next_due_at->lessThanOrEqualTo(now()->addDays(14));

            if ($kmDue || $dateDue) {
                $overdue = $vehicle->odometer_km >= $schedule->next_due_km
                    || ($schedule->next_due_at && $schedule->next_due_at->isPast());
                $message = "Maintenance ({$schedule->type}) due for {$vehicle->plate} at {$schedule->next_due_km} km / {$schedule->next_due_at?->toDateString()}.";

                if ($this->createAlertOnce('maintenance_due', $message, $vehicle->id, null, null, $overdue ? AlertSeverity::Critical : AlertSeverity::Warning)) {
                    $createdAlerts++;
                }
            }
        }

        // 4. Unflagged fuel anomalies
        $recentFuelLogs = FuelLog::with('vehicle')
            ->where('is_anomaly', false)
            ->where('distance_km', '>', 0)
            ->where('filled_at', '>=', now()->subDays(7))
            ->get();

        foreach ($recentFuelLogs as $log) {
            [$isAnomaly, $reason] = $fuelService->evaluateAnomaly($log->vehicle_id, $log->liters, $log->distance_km);
            if ($isAnomaly && $reason) {
                $log->update(['is_anomaly' => true, 'anomaly_reason' => $reason]);
                if ($this->createAlertOnce('fuel_anomaly', "{$log->vehicle?->plate}: {$reason}", $log->vehicle_id, null, $log->driver_id, AlertSeverity::Warning)) {
                    $createdAlerts++;
                }
            }
        }

        $this->info("Compliance check complete. Created {$createdAlerts} new alerts.");

        return self::SUCCESS;
    }

    private function createAlertOnce(
        string $type,
        string $message,
        ?int $vehicleId,
        ?int $shipmentId,
        ?int $driverId,
        AlertSeverity $severity,
    ): bool {
        $exists = Alert::query()
            ->unresolved()
            ->where('type', $type)
            ->where('message', $message)
            ->exists();

        if ($exists) {
            return false;
        }

        $alert = Alert::create([
            'type' => $type,
            'severity' => $severity->value,
            'vehicle_id' => $vehicleId,
            'shipment_id' => $shipmentId,
            'driver_id' => $driverId,
            'message' => $message,
        ]);

        event(new AlertCreated($alert));

        return true;
    }
}
