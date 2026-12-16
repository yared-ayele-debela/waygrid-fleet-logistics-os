<?php

namespace App\Jobs;

use App\Mail\DispatchAssignedMail;
use App\Models\DispatchAssignment;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendDispatchNotificationJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 3;

    public function __construct(
        public readonly DispatchAssignment $assignment,
        public readonly string $reason = 'assigned',
    ) {}

    public function handle(): void
    {
        $assignment = $this->assignment->loadMissing(['shipment.origin', 'shipment.destination', 'driver.user', 'vehicle']);
        $driverEmail = $assignment->driver?->user?->email;

        if ($driverEmail) {
            Mail::to($driverEmail)->send(new DispatchAssignedMail($assignment, $this->reason));
        }

        Log::info('Haulora dispatch notification dispatched to driver', [
            'reason' => $this->reason,
            'dispatch_public_id' => $assignment->public_id,
            'shipment_reference' => $assignment->shipment?->reference,
            'driver_email' => $driverEmail,
            'vehicle_plate' => $assignment->vehicle?->plate,
            'mail_sent' => (bool) $driverEmail,
        ]);
    }
}
