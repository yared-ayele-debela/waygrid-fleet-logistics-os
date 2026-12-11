<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Proof of Delivery — {{ $shipment->reference }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #111827; font-size: 11px; margin: 22px; line-height: 1.45; }
        .header { display: table; width: 100%; border-bottom: 2px solid #65A30D; padding-bottom: 12px; margin-bottom: 16px; }
        .header-left { display: table-cell; vertical-align: top; }
        .header-right { display: table-cell; vertical-align: top; text-align: right; }
        .brand { color: #7C3AED; font-size: 18px; font-weight: bold; }
        .doc-title { font-size: 15px; font-weight: bold; color: #14532D; letter-spacing: 0.4px; }
        .verified-pill { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 9px; font-weight: bold; background: #ECFCCB; color: #365314; border: 1px solid #BEF264; margin-top: 4px; }
        .muted { color: #64748B; font-size: 10px; }
        .card { border: 1px solid #D9F99D; background: #F7FEE7; padding: 12px; margin-bottom: 14px; }
        .grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        .grid td { width: 50%; vertical-align: top; border: 1px solid #E2E8F0; padding: 10px; }
        .box-label { font-size: 9px; font-weight: bold; text-transform: uppercase; color: #4D7C0F; letter-spacing: 0.6px; margin-bottom: 4px; }
        table.manifest { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 14px; }
        table.manifest th { background: #F8FAFC; color: #334155; text-align: left; padding: 7px 8px; border: 1px solid #E2E8F0; font-size: 10px; }
        table.manifest td { padding: 7px 8px; border: 1px solid #E2E8F0; font-size: 10px; }
        .sig-img { max-height: 90px; max-width: 260px; border: 1px solid #E2E8F0; background: #FFFFFF; padding: 6px; }
        .photo-img { max-height: 180px; max-width: 100%; border: 1px solid #E2E8F0; }
        .footer { margin-top: 18px; border-top: 1px solid #E2E8F0; padding-top: 8px; font-size: 9px; color: #64748B; text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <div class="header-left">
            <div class="brand">{{ $company?->company_name ?? 'Waygrid Logistics' }}</div>
            <div class="muted">{{ $company?->legal_entity ?? 'Waygrid Freight Operations' }}</div>
        </div>
        <div class="header-right">
            <div class="doc-title">ELECTRONIC PROOF OF DELIVERY (e-POD)</div>
            <div><strong>Shipment Reference:</strong> {{ $shipment->reference }}</div>
            <div><span class="verified-pill">VERIFIED DELIVERY</span></div>
        </div>
    </div>

    <div class="card">
        <div class="box-label">Delivery Confirmation</div>
        <div><strong>Received &amp; Signed By:</strong> {{ $pod?->signed_by ?? 'Authorized Consignee' }}</div>
        <div><strong>Delivered Timestamp:</strong> {{ ($pod?->delivered_at ?? $shipment->actual_end)?->format('Y-m-d H:i T') ?? $generatedAt }}</div>
        @if($pod?->notes)
            <div style="margin-top:4px;"><strong>Delivery Remarks:</strong> {{ $pod->notes }}</div>
        @endif
    </div>

    <table class="grid">
        <tr>
            <td>
                <div class="box-label">Origin</div>
                <div><strong>{{ $shipment->origin?->name }}</strong></div>
                <div>{{ $shipment->origin?->address }}</div>
                <div>{{ $shipment->origin?->city }}, {{ $shipment->origin?->country }}</div>
            </td>
            <td>
                <div class="box-label">Destination / Consignee</div>
                <div><strong>{{ $shipment->customer_name ?? 'Consignee' }}</strong></div>
                <div>{{ $shipment->destination?->name }} — {{ $shipment->destination?->address }}</div>
                <div>{{ $shipment->destination?->city }}, {{ $shipment->destination?->country }}</div>
            </td>
        </tr>
    </table>

    <div class="box-label">Delivered Cargo Summary</div>
    <table class="manifest">
        <thead>
            <tr>
                <th>Unit Ref</th>
                <th>Description</th>
                <th>Pallets</th>
                <th>Weight (kg)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($shipment->freightUnits as $unit)
                <tr>
                    <td><strong>{{ $unit->reference }}</strong></td>
                    <td>{{ $unit->description }}</td>
                    <td>{{ $unit->pallets }}</td>
                    <td>{{ number_format((float) $unit->weight_kg, 1) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="4" style="text-align:center;color:#64748B;">Cargo delivered as manifested.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <table class="grid">
        <tr>
            <td>
                <div class="box-label">Consignee Digital Signature</div>
                @if($signatureDataUri)
                    <img src="{{ $signatureDataUri }}" alt="Consignee Signature" class="sig-img">
                @else
                    <div style="padding:18px 0;font-style:italic;color:#334155;">
                        Electronically acknowledged by {{ $pod?->signed_by ?? 'Consignee' }}
                    </div>
                @endif
            </td>
            <td>
                <div class="box-label">Dock Delivery Photo</div>
                @if($photoDataUri)
                    <img src="{{ $photoDataUri }}" alt="Delivery Photo" class="photo-img">
                @else
                    <div class="muted" style="padding:18px 0;">No dock photo attached to this delivery record.</div>
                @endif
            </td>
        </tr>
    </table>

    <div class="footer">
        Generated {{ $generatedAt }} • {{ $company?->company_name ?? 'Waygrid Logistics' }} Verified e-POD • Ref {{ $shipment->reference }}
    </div>
</body>
</html>
