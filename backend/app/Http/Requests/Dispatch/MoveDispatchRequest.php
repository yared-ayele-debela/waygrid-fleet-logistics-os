<?php

namespace App\Http\Requests\Dispatch;

use App\Enums\DispatchStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MoveDispatchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', Rule::in(DispatchStatus::values())],
        ];
    }
}
