<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Haulora Report — {{ $title }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #111827; font-size: 12px; margin: 24px; }
        .header { border-bottom: 2px solid #7C3AED; padding-bottom: 12px; margin-bottom: 20px; }
        .brand { color: #7C3AED; font-size: 20px; font-weight: bold; }
        .meta { color: #64748B; font-size: 11px; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th { background: #F5F3FF; color: #4C1D95; text-align: left; padding: 8px; border: 1px solid #DDD6FE; font-size: 11px; }
        td { padding: 7px 8px; border: 1px solid #E5E7EB; }
        tr:nth-child(even) td { background: #F9FAFB; }
    </style>
</head>
<body>
    <div class="header">
        <div class="brand">Haulora — {{ $title }}</div>
        <div class="meta">Generated at {{ $generatedAt }} | Period: {{ $from }} to {{ $to }}</div>
    </div>

    <table>
        <thead>
            <tr>
                @foreach ($headings as $heading)
                    <th>{{ $heading }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach ($rows as $row)
                <tr>
                    @foreach ($row as $cell)
                        <td>{{ $cell }}</td>
                    @endforeach
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
