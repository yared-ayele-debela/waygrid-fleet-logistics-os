<?php

namespace App\Http\Requests\Vehicle;

use Illuminate\Foundation\Http\FormRequest;

class StoreVehicleDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', 'string', 'max:64'],
            'name' => ['nullable', 'string', 'max:160'],
            'file' => ['required_without:file_path', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
            'file_path' => ['required_without:file', 'string', 'max:255'],
            'expires_at' => ['required', 'date'],
        ];
    }
}
