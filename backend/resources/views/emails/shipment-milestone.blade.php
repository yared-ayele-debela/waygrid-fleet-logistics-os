<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Shipment Update — {{ $payload['shipment']['reference'] ?? 'Waygrid' }}</title>
</head>
<body style="margin:0;padding:24px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
    @php
        $milestone = $payload['milestone'] ?? 'update';
        $shipment = $payload['shipment'] ?? [];
        $trackingUrl = $payload['tracking_url'] ?? '#';
        $docs = $payload['documents'] ?? [];
        $accentColor = match ($milestone) {
            'delivery' => '#65A30D',
            'delay' => '#DC2626',
            'pickup' => '#7C3AED',
            default => '#4F46E5',
        };
        $title = match ($milestone) {
            'pickup' => 'Shipment Picked Up & En Route',
            'delay' => 'Shipment Delay Advisory',
            'delivery' => 'Shipment Delivered — POD Ready',
            'test' => 'Test Tracking Notification',
            default => 'Shipment Status Update',
        };
    @endphp

    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
        <div style="background:{{ $accentColor }};padding:22px 24px;color:#FFFFFF;">
            <div style="font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.9;">
                Waygrid Live Tracking Alert
            </div>
            <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">{{ $title }}</h1>
        </div>

        <div style="padding:24px;">
            <p style="margin:0 0 16px;font-size:14px;color:#334155;">
                Hello {{ $shipment['customer_name'] ?? 'Customer' }}, here is the latest automated status update for shipment
                <strong>{{ $shipment['reference'] ?? 'N/A' }}</strong>.
            </p>

            <table style="width:100%;border-collapse:collapse;margin-bottom:20px;background:#F8FAFC;border-radius:12px;">
                <tr>
                    <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;">Route Corridor</td>
                    <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;text-align:right;">
                        {{ $shipment['origin']['city'] ?? 'Origin' }} &rarr; {{ $shipment['destination']['city'] ?? 'Destination' }}
                    </td>
                </tr>
                <tr>
                    <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;font-size:12px;color:#64748B;">Current Status</td>
                    <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;text-align:right;">
                        {{ strtoupper(str_replace('_', ' ', $shipment['status'] ?? 'in_transit')) }} ({{ $shipment['progress_percent'] ?? 0 }}%)
                    </td>
                </tr>
                @if(! empty($shipment['scheduled_end']))
                    <tr>
                        <td style="padding:10px 14px;font-size:12px;color:#64748B;">Scheduled ETA</td>
                        <td style="padding:10px 14px;font-size:13px;font-weight:600;text-align:right;">
                            {{ $shipment['scheduled_end'] }}
                        </td>
                    </tr>
                @endif
            </table>

            @if(! empty($payload['note']))
                <p style="margin:0 0 20px;padding:12px 14px;background:#FEF3C7;border-radius:10px;font-size:13px;color:#92400E;">
                    <strong>Note:</strong> {{ $payload['note'] }}
                </p>
            @endif

            <div style="text-align:center;margin:24px 0;">
                <a href="{{ $trackingUrl }}"
                   style="display:inline-block;background:#7C3AED;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px;">
                    Open Live Tracking Portal
                </a>
            </div>

            @if(! empty($docs['bol_pdf_url']) || ! empty($docs['pod_pdf_url']))
                <div style="text-align:center;font-size:12px;color:#475569;margin-top:8px;">
                    @if(! empty($docs['bol_pdf_url']))
                        <a href="{{ $docs['bol_pdf_url'] }}" style="color:#7C3AED;font-weight:600;margin:0 8px;">Download BOL (PDF)</a>
                    @endif
                    @if(! empty($docs['pod_pdf_url']))
                        <a href="{{ $docs['pod_pdf_url'] }}" style="color:#65A30D;font-weight:600;margin:0 8px;">Download POD (PDF)</a>
                    @endif
                </div>
            @endif
        </div>

        <div style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
            No login required. Track live truck position, ETA, stop progress, and documents anytime at {{ $trackingUrl }}
        </div>
    </div>
</body>
</html>
