<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class LoadPlanAssignmentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'load_plan_id' => $this->load_plan_id,
            'bay_id' => $this->bay_id,
            'bay_code' => $this->whenLoaded('bay', fn () => $this->bay?->code),
            'bay_row' => $this->whenLoaded('bay', fn () => $this->bay?->row),
            'bay_col' => $this->whenLoaded('bay', fn () => $this->bay?->col),
            'bay_max_weight_kg' => $this->whenLoaded('bay', fn () => $this->bay?->max_weight_kg),
            'freight_unit_id' => $this->freight_unit_id,
            'freight_unit' => new FreightUnitResource($this->whenLoaded('freightUnit')),
            'sequence' => $this->sequence,
        ];
    }
}
