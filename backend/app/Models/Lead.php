<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Lead extends Model
{
    use HasFactory;
    use HasPublicUlid;

    protected $fillable = [
        'public_id',
        'type',
        'name',
        'email',
        'company',
        'fleet_size',
        'plan',
        'message',
        'ip_address',
    ];
}
