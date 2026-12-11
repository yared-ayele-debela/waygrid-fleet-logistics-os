<?php

namespace App\Services\Notifications;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SmsDispatcher
{
    /**
     * Dispatch an SMS message via configured provider (twilio, webhook, or log fallback).
     *
     * @return array{ok: bool, status_code: int, message: string}
     */
    public function send(string $to, string $body, array $metadata = []): array
    {
        $driver = (string) config('haulora.notifications.sms_driver', 'log');

        if ($driver === 'twilio') {
            $sid = (string) config('haulora.notifications.twilio_sid');
            $token = (string) config('haulora.notifications.twilio_token');
            $from = (string) config('haulora.notifications.twilio_from');

            if ($sid === '' || $token === '' || $from === '') {
                return [
                    'ok' => false,
                    'status_code' => 500,
                    'message' => 'Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM) are incomplete.',
                ];
            }

            $response = Http::timeout(10)
                ->withBasicAuth($sid, $token)
                ->asForm()
                ->post("https://api.twilio.com/2010-04-01/Accounts/{$sid}/Messages.json", [
                    'To' => $to,
                    'From' => $from,
                    'Body' => $body,
                ]);

            return [
                'ok' => $response->successful(),
                'status_code' => $response->status(),
                'message' => mb_substr($response->body(), 0, 500),
            ];
        }

        if ($driver === 'webhook') {
            $url = (string) config('haulora.notifications.sms_webhook_url');
            if ($url === '') {
                return [
                    'ok' => false,
                    'status_code' => 500,
                    'message' => 'SMS_WEBHOOK_URL is not configured.',
                ];
            }

            $response = Http::timeout(10)->post($url, [
                'to' => $to,
                'body' => $body,
                'metadata' => $metadata,
            ]);

            return [
                'ok' => $response->successful(),
                'status_code' => $response->status(),
                'message' => mb_substr($response->body(), 0, 500),
            ];
        }

        Log::info('Haulora customer SMS dispatched (log driver)', [
            'to' => $to,
            'body' => $body,
            'metadata' => $metadata,
        ]);

        return [
            'ok' => true,
            'status_code' => 200,
            'message' => 'Logged via local SMS driver.',
        ];
    }
}
