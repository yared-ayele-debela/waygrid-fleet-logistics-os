<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BayLayout extends Model
{
    use HasFactory;
    use HasPublicUlid;

    protected $fillable = [
        'public_id',
        'name',
        'rows',
        'cols',
    ];

    protected function casts(): array
    {
        return [
            'rows' => 'integer',
            'cols' => 'integer',
        ];
    }

    public function bays(): HasMany
    {
        return $this->hasMany(Bay::class)->orderBy('row')->orderBy('col');
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }
}
