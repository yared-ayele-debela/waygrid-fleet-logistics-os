<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CompanySetting extends Model
{
    protected $fillable = [
        'company_name',
        'legal_entity',
        'tax_id',
        'hq_address',
        'timezone',
        'currency',
        'distance_unit',
        'weight_unit',
        'integrations',
    ];

    protected function casts(): array
    {
        return [
            'integrations' => 'array',
        ];
    }
}
