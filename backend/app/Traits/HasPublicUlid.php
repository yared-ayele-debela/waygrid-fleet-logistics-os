<?php

namespace App\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Generates a ULID public identifier on creation and enables route-model
 * binding by either public_id (ULID) or numeric primary key id.
 */
trait HasPublicUlid
{
    public static function bootHasPublicUlid(): void
    {
        static::creating(function (Model $model): void {
            if (empty($model->public_id)) {
                $model->public_id = (string) Str::ulid();
            }
        });
    }

    public function resolveRouteBinding($value, $field = null): ?Model
    {
        if ($field !== null) {
            return $this->where($field, $value)->first();
        }

        if (Str::isUlid((string) $value)) {
            return $this->where('public_id', $value)->first();
        }

        if (ctype_digit((string) $value)) {
            return $this->where($this->getKeyName(), (int) $value)->first();
        }

        return $this->where('public_id', $value)->first();
    }
}
