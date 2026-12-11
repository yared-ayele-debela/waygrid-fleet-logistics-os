<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Bay extends Model
{
    use HasFactory;

    protected $fillable = [
        'bay_layout_id',
        'code',
        'row',
        'col',
        'max_weight_kg',
    ];

    protected function casts(): array
    {
        return [
            'row' => 'integer',
            'col' => 'integer',
            'max_weight_kg' => 'float',
        ];
    }

    public function bayLayout(): BelongsTo
    {
        return $this->belongsTo(BayLayout::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(LoadPlanAssignment::class);
    }
}
