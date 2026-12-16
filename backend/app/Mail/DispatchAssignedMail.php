<?php

namespace App\Mail;

use App\Models\DispatchAssignment;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DispatchAssignedMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public readonly DispatchAssignment $assignment,
        public readonly string $reason = 'assigned',
    ) {}

    public function envelope(): Envelope
    {
        $reference = $this->assignment->shipment?->reference ?? 'Shipment';
        $actionLabel = match ($this->reason) {
            'resent' => 'Dispatch Instructions Resent',
            'status_moved' => 'Dispatch Status Updated',
            default => 'New Dispatch Assignment',
        };

        return new Envelope(
            subject: "[Waygrid] {$actionLabel}: {$reference}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.dispatch-assigned',
            with: [
                'assignment' => $this->assignment,
                'reason' => $this->reason,
                'portalUrl' => rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/').'/dispatch',
            ],
        );
    }
}
