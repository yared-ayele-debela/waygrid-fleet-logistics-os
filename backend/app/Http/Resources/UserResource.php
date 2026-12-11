<?php

namespace App\Http\Resources;

use App\Enums\UserRole;
use Illuminate\Http\Request;

class UserResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $roleValue = $this->role instanceof UserRole ? $this->role->value : (string) $this->role;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $roleValue,
            'roles' => $this->whenLoaded('roles', fn () => $this->roles->pluck('name')->values(), [$roleValue]),
            'permissions' => $this->getAllPermissions()->pluck('name')->values(),
            'avatar' => $this->avatar,
            'locale' => $this->locale,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
