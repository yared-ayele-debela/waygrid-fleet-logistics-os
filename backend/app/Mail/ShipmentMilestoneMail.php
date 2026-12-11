<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ShipmentMilestoneMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public readonly array $payload,
    ) {}

    public function envelope(): Envelope
    {
        $reference = (string) ($this->payload['shipment']['reference'] ?? 'Shipment');
        $milestone = (string) ($this->payload['milestone'] ?? 'update');

        $label = match ($milestone) {
            'pickup' => 'Picked Up & In Transit',
            'delay' => 'Delay Advisory',
            'delivery' => 'Delivered — POD Available',
            'test' => 'Test Tracking Notification',
            default => 'Status Update',
        };

        return new Envelope(
            subject: "[Waygrid] {$reference}: {$label}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.shipment-milestone',
            with: [
                'payload' => $this->payload,
            ],
        );
    }
}
