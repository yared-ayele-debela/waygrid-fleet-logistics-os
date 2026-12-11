<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Bill of Lading — {{ $shipment->reference }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #111827; font-size: 11px; margin: 22px; line-height: 1.45; }
        .header { display: table; width: 100%; border-bottom: 2px solid #7C3AED; padding-bottom: 12px; margin-bottom: 16px; }
        .header-left { display: table-cell; vertical-align: top; }
        .header-right { display: table-cell; vertical-align: top; text-align: right; }
        .brand { color: #7C3AED; font-size: 18px; font-weight: bold; }
        .doc-title { font-size: 15px; font-weight: bold; color: #0F172A; letter-spacing: 0.4px; }
        .muted { color: #64748B; font-size: 10px; }
        .grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        .grid td { width: 50%; vertical-align: top; border: 1px solid #E2E8F0; padding: 10px; }
        .box-label { font-size: 9px; font-weight: bold; text-transform: uppercase; color: #7C3AED; letter-spacing: 0.6px; margin-bottom: 4px; }
        .box-title { font-size: 12px; font-weight: bold; color: #0F172A; margin-bottom: 2px; }
        table.manifest { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 16px; }
        table.manifest th { background: #F5F3FF; color: #4C1D95; text-align: left; padding: 7px 8px; border: 1px solid #DDD6FE; font-size: 10px; }
        table.manifest td { padding: 7px 8px; border: 1px solid #E5E7EB; font-size: 10px; }
        table.manifest tr:nth-child(even) td { background: #F8FAFC; }
        .badge { display: inline-block; padding: 2px 6px; border-radius: 999px; font-size: 9px; font-weight: bold; background: #EDE9FE; color: #5B21B6; }
        .summary-bar { background: #F8FAFC; border: 1px solid #E2E8F0; padding: 10px; margin-bottom: 16px; }
        .sig-table { width: 100%; border-collapse: collapse; margin-top: 18px; }
        .sig-table td { width: 33.3%; border: 1px solid #CBD5E1; padding: 10px; height: 64px; vertical-align: top; }
        .footer { margin-top: 18px; border-top: 1px solid #E2E8F0; padding-top: 8px; font-size: 9px; color: #64748B; text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <div class="header-left">
            <div class="brand">{{ $company?->company_name ?? 'Waygrid Logistics' }}</div>
            <div class="muted">{{ $company?->legal_entity ?? 'Waygrid Freight Operations' }}</div>
            @if($company?->hq_address)
                <div class="muted">{{ $company->hq_address }}</div>
            @endif
        </div>
        <div class="header-right">
            <div class="doc-title">STRAIGHT BILL OF LADING</div>
            <div><strong>BOL / Reference:</strong> {{ $shipment->reference }}</div>
            <div class="muted">Issued: {{ $generatedAt }}</div>
            <div style="margin-top:4px;"><span class="badge">{{ strtoupper(str_replace('_', ' ', $shipment->status?->value ?? (string) $shipment->status)) }}</span></div>
        </div>
    </div>

    <table class="grid">
        <tr>
            <td>
                <div class="box-label">Shipper / Origin Facility</div>
                <div class="box-title">{{ $shipment->origin?->name ?? 'Origin Terminal' }}</div>
                <div>{{ $shipment->origin?->address }}</div>
                <div>{{ $shipment->origin?->city }}, {{ $shipment->origin?->country }}</div>
                <div class="muted" style="margin-top:6px;">
                    Scheduled Pickup: {{ $shipment->scheduled_start?->format('Y-m-d H:i') ?? 'TBD' }}
                </div>
            </td>
            <td>
                <div class="box-label">Consignee / Destination</div>
                <div class="box-title">{{ $shipment->customer_name ?? 'Consignee' }}</div>
                <div>{{ $shipment->destination?->name }}</div>
                <div>{{ $shipment->destination?->address }}</div>
                <div>{{ $shipment->destination?->city }}, {{ $shipment->destination?->country }}</div>
                <div class="muted" style="margin-top:6px;">
                    Scheduled Delivery: {{ $shipment->scheduled_end?->format('Y-m-d H:i') ?? 'TBD' }}
                </div>
            </td>
        </tr>
    </table>

    <div class="summary-bar">
        <strong>Carrier Equipment:</strong>
        {{ $shipment->vehicle ? "{$shipment->vehicle->plate} ({$shipment->vehicle->make} {$shipment->vehicle->model})" : 'Pending Equipment Assignment' }}
        &nbsp;|&nbsp;
        <strong>Corridor Distance:</strong> {{ number_format((float) $shipment->distance_km, 1) }} km
        &nbsp;|&nbsp;
        <strong>Total Weight:</strong> {{ number_format((float) $shipment->freightUnits->sum('weight_kg'), 1) }} kg
        &nbsp;|&nbsp;
        <strong>Total Pallets:</strong> {{ (int) $shipment->freightUnits->sum('pallets') }}
    </div>

    <div class="box-label">Freight Units Manifest</div>
    <table class="manifest">
        <thead>
            <tr>
                <th>Unit Ref</th>
                <th>Cargo Description</th>
                <th>Pallets</th>
                <th>Weight (kg)</th>
                <th>Handling Requirements</th>
                <th>Priority</th>
            </tr>
        </thead>
        <tbody>
            @forelse($shipment->freightUnits as $unit)
                <tr>
                    <td><strong>{{ $unit->reference }}</strong></td>
                    <td>{{ $unit->description }}</td>
                    <td>{{ $unit->pallets }}</td>
                    <td>{{ number_format((float) $unit->weight_kg, 1) }}</td>
                    <td>
                        @if($unit->temperature_controlled) Temp-Controlled @endif
                        @if($unit->fragile) {{ $unit->temperature_controlled ? '• ' : '' }}Fragile @endif
                        @if(! $unit->temperature_controlled && ! $unit->fragile) Standard Dry @endif
                    </td>
                    <td>{{ strtoupper((string) $unit->priority) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" style="text-align:center;color:#64748B;">No itemized freight units listed.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    @if($shipment->notes)
        <div class="summary-bar">
            <div class="box-label">Special Handling Instructions</div>
            <div>{{ $shipment->notes }}</div>
        </div>
    @endif

    <table class="sig-table">
        <tr>
            <td>
                <div class="box-label">Shipper Signature &amp; Date</div>
                <div class="muted" style="margin-top:28px;">__________________________</div>
            </td>
            <td>
                <div class="box-label">Carrier / Driver Signature</div>
                <div class="muted" style="margin-top:28px;">__________________________</div>
            </td>
            <td>
                <div class="box-label">Consignee Receipt Signature</div>
                <div class="muted" style="margin-top:28px;">__________________________</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        Electronic Bill of Lading generated by {{ $company?->company_name ?? 'Waygrid Logistics' }} Public Customer Tracking Portal • Reference {{ $shipment->reference }}
    </div>
</body>
</html>
