<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Waygrid Dispatch Notification</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f5f7; margin: 0; padding: 24px; color: #111827;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb; overflow: hidden;">
        <tr>
            <td style="background: #7c3aed; padding: 20px 24px; color: #ffffff;">
                <h1 style="margin: 0; font-size: 18px; font-weight: 700;">Waygrid Dispatch Notification</h1>
                <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">
                    Shipment {{ $assignment->shipment?->reference ?? 'N/A' }}
                </p>
            </td>
        </tr>
        <tr>
            <td style="padding: 24px; font-size: 14px; line-height: 1.6;">
                <p style="margin-top: 0;">
                    Hello {{ $assignment->driver?->user?->name ?? 'Driver' }},
                </p>
                <p>
                    You have an active dispatch update ({{ str_replace('_', ' ', $reason) }}) for
                    <strong>{{ $assignment->shipment?->reference ?? 'your assigned shipment' }}</strong>.
                </p>
                <table width="100%" cellpadding="8" cellspacing="0" style="background: #f9fafb; border-radius: 12px; border: 1px solid #e5e7eb; font-size: 13px;">
                    <tr>
                        <td style="color: #6b7280; width: 40%;">Route</td>
                        <td style="font-weight: 600;">
                            {{ $assignment->shipment?->origin?->city ?? 'Origin' }} &rarr; {{ $assignment->shipment?->destination?->city ?? 'Destination' }}
                        </td>
                    </tr>
                    <tr>
                        <td style="color: #6b7280;">Vehicle</td>
                        <td style="font-weight: 600;">
                            {{ $assignment->vehicle?->plate ?? 'TBD' }}
                            @if($assignment->vehicle?->make)
                                ({{ $assignment->vehicle->make }} {{ $assignment->vehicle->model }})
                            @endif
                        </td>
                    </tr>
                    <tr>
                        <td style="color: #6b7280;">Scheduled Departure</td>
                        <td style="font-weight: 600;">
                            {{ $assignment->shipment?->scheduled_start?->format('M j, Y H:i') ?? 'See dispatch board' }} UTC
                        </td>
                    </tr>
                    <tr>
                        <td style="color: #6b7280;">Status</td>
                        <td style="font-weight: 600; text-transform: uppercase;">
                            {{ $assignment->status?->value ?? $assignment->status }}
                        </td>
                    </tr>
                </table>
                <p style="margin: 20px 0 0;">
                    <a href="{{ $portalUrl }}" style="display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; font-weight: 600; padding: 10px 18px; border-radius: 999px; font-size: 13px;">
                        Open Dispatch Board
                    </a>
                </p>
            </td>
        </tr>
    </table>
</body>
</html>
