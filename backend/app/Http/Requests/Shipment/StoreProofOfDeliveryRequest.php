<?php

namespace App\Http\Requests\Shipment;

use Illuminate\Foundation\Http\FormRequest;

class StoreProofOfDeliveryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'signed_by' => ['required', 'string', 'max:120'],
            'signature' => ['nullable', 'file', 'mimes:png,jpg,jpeg,pdf', 'max:5120'],
            'signature_path' => ['nullable', 'string', 'max:255'],
            'photo' => ['nullable', 'file', 'mimes:png,jpg,jpeg', 'max:10240'],
            'photo_path' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'delivered_at' => ['nullable', 'date'],
        ];
    }
}
