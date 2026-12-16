<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ComplianceReminderMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    /**
     * @param  array<int, array{type: string, severity: string, message: string}>  $alerts
     */
    public function __construct(
        public readonly array $alerts,
    ) {}

    public function envelope(): Envelope
    {
        $count = count($this->alerts);

        return new Envelope(
            subject: "[Waygrid] Fleet Compliance Digest ({$count} new ".($count === 1 ? 'alert' : 'alerts').')',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.compliance-reminder',
            with: [
                'alerts' => $this->alerts,
                'dashboardUrl' => rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/').'/app',
            ],
        );
    }
}
