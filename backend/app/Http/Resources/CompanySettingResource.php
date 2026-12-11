<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class CompanySettingResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'company_name' => $this->company_name,
            'legal_entity' => $this->legal_entity,
            'tax_id' => $this->tax_id,
            'hq_address' => $this->hq_address,
            'timezone' => $this->timezone,
            'currency' => $this->currency,
            'distance_unit' => $this->distance_unit,
            'weight_unit' => $this->weight_unit,
            'integrations' => $this->integrations ?? [],
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
