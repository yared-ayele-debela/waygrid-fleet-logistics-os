<?php

namespace App\Console\Commands;

use App\Enums\AlertSeverity;
use App\Enums\UserRole;
use App\Events\AlertCreated;
use App\Mail\ComplianceReminderMail;
use App\Models\Alert;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\MaintenanceSchedule;
use App\Models\NotificationRule;
use App\Models\User;
use App\Models\VehicleDocument;
use App\Services\FuelService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

class RunFleetComplianceChecksCommand extends Command
{
    protected $signature = 'haulora:run-compliance-checks';

    protected $description = 'Daily scan for expiring vehicle documents, driver licenses, due maintenance, and fuel burn anomalies.';

    public function handle(FuelService $fuelService): int
    {
        $createdAlerts = [];

        // 1. Vehicle documents expiring within 30 days
        $docWarningDays = (int) config('haulora.compliance.document_expiry_warning_days', 30);
        $expiringDocs = VehicleDocument::with('vehicle')
            ->expiringWithin($docWarningDays)
            ->get();

        foreach ($expiringDocs as $doc) {
            $message = "Document {$doc->type} for {$doc->vehicle?->plate} expires on {$doc->expires_at?->toDateString()}.";
            $alert = $this->createAlertOnce('document_expiry', $message, $doc->vehicle_id, null, null, $doc->expires_at?->isPast() ? AlertSeverity::Critical : AlertSeverity::Warning);
            if ($alert) {
                $createdAlerts[] = $alert;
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

            $alert = $this->createAlertOnce('license_expiry', $message, null, null, $driver->id, $expired ? AlertSeverity::Critical : AlertSeverity::Warning);
            if ($alert) {
                $createdAlerts[] = $alert;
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

                $alert = $this->createAlertOnce('maintenance_due', $message, $vehicle->id, null, null, $overdue ? AlertSeverity::Critical : AlertSeverity::Warning);
                if ($alert) {
                    $createdAlerts[] = $alert;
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
                $alert = $this->createAlertOnce('fuel_anomaly', "{$log->vehicle?->plate}: {$reason}", $log->vehicle_id, null, $log->driver_id, AlertSeverity::Warning);
                if ($alert) {
                    $createdAlerts[] = $alert;
                }
            }
        }

        $count = count($createdAlerts);
        if ($count > 0) {
            $this->dispatchComplianceDigestEmails($createdAlerts);
        }

        $this->info("Compliance check complete. Created {$count} new alerts.");

        return self::SUCCESS;
    }

    /**
     * @param  array<int, Alert>  $alerts
     */
    private function dispatchComplianceDigestEmails(array $alerts): void
    {
        $payload = array_map(static fn (Alert $a): array => [
            'type' => (string) $a->type,
            'severity' => $a->severity instanceof AlertSeverity ? $a->severity->value : (string) $a->severity,
            'message' => (string) $a->message,
        ], $alerts);

        $subscribedUserIds = NotificationRule::query()
            ->where('channel', 'email')
            ->where('enabled', true)
            ->pluck('user_id')
            ->unique()
            ->all();

        $recipients = $subscribedUserIds !== []
            ? User::query()->whereIn('id', $subscribedUserIds)->pluck('email')->filter()->unique()->all()
            : User::query()
                ->whereIn('role', [UserRole::Admin->value, UserRole::FleetManager->value])
                ->pluck('email')
                ->filter()
                ->unique()
                ->all();

        foreach ($recipients as $email) {
            Mail::to($email)->queue(new ComplianceReminderMail($payload));
        }
    }

    private function createAlertOnce(
        string $type,
        string $message,
        ?int $vehicleId,
        ?int $shipmentId,
        ?int $driverId,
        AlertSeverity $severity,
    ): ?Alert {
        $exists = Alert::query()
            ->unresolved()
            ->where('type', $type)
            ->where('message', $message)
            ->exists();

        if ($exists) {
            return null;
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

        return $alert;
    }
}
