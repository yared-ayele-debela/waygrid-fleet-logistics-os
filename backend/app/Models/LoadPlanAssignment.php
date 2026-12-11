<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoadPlanAssignment extends Model
{
    use HasFactory;

    protected $fillable = [
        'load_plan_id',
        'freight_unit_id',
        'bay_id',
        'sequence',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
        ];
    }

    public function loadPlan(): BelongsTo
    {
        return $this->belongsTo(LoadPlan::class);
    }

    public function freightUnit(): BelongsTo
    {
        return $this->belongsTo(FreightUnit::class);
    }

    public function bay(): BelongsTo
    {
        return $this->belongsTo(Bay::class);
    }
}
