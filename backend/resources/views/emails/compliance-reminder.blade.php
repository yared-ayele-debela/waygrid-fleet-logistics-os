<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Waygrid Compliance Digest</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f5f7; margin: 0; padding: 24px; color: #111827;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb; overflow: hidden;">
        <tr>
            <td style="background: #111827; padding: 20px 24px; color: #ffffff;">
                <h1 style="margin: 0; font-size: 18px; font-weight: 700;">Waygrid Compliance &amp; Safety Reminders</h1>
                <p style="margin: 4px 0 0; font-size: 13px; color: #d1d5db;">
                    {{ count($alerts) }} new compliance {{ count($alerts) === 1 ? 'item requires' : 'items require' }} attention
                </p>
            </td>
        </tr>
        <tr>
            <td style="padding: 24px; font-size: 14px; line-height: 1.5;">
                <ul style="list-style: none; margin: 0; padding: 0;">
                    @foreach($alerts as $item)
                        <li style="margin-bottom: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid {{ $item['severity'] === 'critical' ? '#fecdd3' : '#fde68a' }}; background: {{ $item['severity'] === 'critical' ? '#fff1f2' : '#fffbeb' }};">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: {{ $item['severity'] === 'critical' ? '#be123c' : '#b45309' }};">
                                {{ str_replace('_', ' ', $item['type']) }} &bull; {{ $item['severity'] }}
                            </div>
                            <div style="margin-top: 4px; font-size: 13px; color: #1f2937;">
                                {{ $item['message'] }}
                            </div>
                        </li>
                    @endforeach
                </ul>
                <p style="margin: 20px 0 0;">
                    <a href="{{ $dashboardUrl }}" style="display: inline-block; background: #7c3aed; color: #ffffff; text-decoration: none; font-weight: 600; padding: 10px 18px; border-radius: 999px; font-size: 13px;">
                        Review Fleet Alerts
                    </a>
                </p>
            </td>
        </tr>
    </table>
</body>
</html>
