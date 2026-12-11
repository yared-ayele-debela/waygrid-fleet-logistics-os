<?php

namespace App\Jobs;

use App\Mail\ShipmentMilestoneMail;
use App\Models\ShipmentNotificationLog;
use App\Services\Notifications\SmsDispatcher;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SendShipmentNotificationJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [10, 60, 300];

    public function __construct(
        public readonly int $notificationLogId,
    ) {}

    public function handle(SmsDispatcher $smsDispatcher): void
    {
        $log = ShipmentNotificationLog::with(['subscription', 'shipment'])->find($this->notificationLogId);
        if (! $log) {
            return;
        }

        $payload = $log->payload ?? [];

        try {
            match ($log->channel) {
                'email' => $this->deliverEmail($log, $payload),
                'sms' => $this->deliverSms($log, $payload, $smsDispatcher),
                'webhook' => $this->deliverWebhook($log, $payload),
                default => $log->update([
                    'status' => 'failed',
                    'response_body' => "Unsupported notification channel: {$log->channel}",
                ]),
            };
        } catch (Throwable $e) {
            $log->update([
                'status' => 'failed',
                'response_body' => mb_substr($e->getMessage(), 0, 1000),
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function deliverEmail(ShipmentNotificationLog $log, array $payload): void
    {
        Mail::to($log->recipient)->send(new ShipmentMilestoneMail($payload));

        $log->update([
            'status' => 'sent',
            'response_code' => 200,
            'response_body' => 'Email accepted by mailer.',
            'sent_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function deliverSms(ShipmentNotificationLog $log, array $payload, SmsDispatcher $smsDispatcher): void
    {
        $ref = (string) ($payload['shipment']['reference'] ?? 'Shipment');
        $origin = (string) ($payload['shipment']['origin']['city'] ?? 'Origin');
        $dest = (string) ($payload['shipment']['destination']['city'] ?? 'Destination');
        $trackingUrl = (string) ($payload['tracking_url'] ?? '');
        $milestone = (string) ($payload['milestone'] ?? 'update');

        $headline = match ($milestone) {
            'pickup' => "picked up in {$origin} and is now en route to {$dest}",
            'delay' => "is experiencing a delay on the {$origin} -> {$dest} corridor",
            'delivery' => "was delivered in {$dest}. POD is ready",
            'test' => 'test alert verified',
            default => "updated ({$origin} -> {$dest})",
        };

        $body = "[Waygrid] Shipment {$ref} {$headline}. Track live: {$trackingUrl}";
        $result = $smsDispatcher->send($log->recipient, $body, [
            'shipment_reference' => $ref,
            'event' => $payload['event'] ?? $milestone,
            'delivery_id' => $log->public_id,
        ]);

        $log->update([
            'status' => $result['ok'] ? 'sent' : 'failed',
            'response_code' => $result['status_code'],
            'response_body' => $result['message'],
            'sent_at' => $result['ok'] ? now() : null,
        ]);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function deliverWebhook(ShipmentNotificationLog $log, array $payload): void
    {
        $url = $log->recipient;
        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
        if (! in_array($scheme, ['http', 'https'], true)) {
            $log->update([
                'status' => 'failed',
                'response_body' => 'Webhook URL must use http or https scheme.',
            ]);

            return;
        }

        $jsonBody = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $timestamp = (string) now()->timestamp;

        $headers = [
            'Content-Type' => 'application/json',
            'User-Agent' => 'Waygrid-Haulora-Webhooks/1.0',
            'X-Haulora-Event' => (string) ($payload['event'] ?? "shipment.{$log->event}"),
            'X-Haulora-Delivery' => $log->public_id,
            'X-Haulora-Timestamp' => $timestamp,
        ];

        $secret = $log->subscription?->webhook_secret;
        if (is_string($secret) && $secret !== '') {
            $signature = hash_hmac('sha256', "{$timestamp}.{$jsonBody}", $secret);
            $headers['X-Haulora-Signature'] = "sha256={$signature}";
        }

        $timeout = (int) config('haulora.notifications.webhook_timeout_seconds', 10);
        $response = Http::timeout($timeout)
            ->withHeaders($headers)
            ->withBody($jsonBody, 'application/json')
            ->post($url);

        $log->update([
            'status' => $response->successful() ? 'sent' : 'failed',
            'response_code' => $response->status(),
            'response_body' => mb_substr($response->body(), 0, 1000),
            'sent_at' => $response->successful() ? now() : null,
        ]);
    }
}
