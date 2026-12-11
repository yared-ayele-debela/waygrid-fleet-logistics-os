<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lead\StoreLeadRequest;
use App\Models\Lead;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;

class LeadController extends Controller
{
    use ApiResponder;

    public function store(StoreLeadRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $lead = Lead::create([
            'type' => $validated['type'] ?? 'demo',
            'name' => $validated['name'] ?? null,
            'email' => strtolower(trim($validated['email'])),
            'company' => $validated['company'] ?? null,
            'fleet_size' => $validated['fleet_size'] ?? null,
            'plan' => $validated['plan'] ?? null,
            'message' => $validated['message'] ?? null,
            'ip_address' => $request->ip(),
        ]);

        return $this->createdResponse([
            'id' => $lead->id,
            'public_id' => $lead->public_id,
            'type' => $lead->type,
            'email' => $lead->email,
            'created_at' => $lead->created_at?->toIso8601String(),
        ]);
    }
}
