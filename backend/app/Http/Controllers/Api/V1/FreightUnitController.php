<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\FreightUnitResource;
use App\Models\FreightUnit;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FreightUnitController extends Controller
{
    use ApiResponder;

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', FreightUnit::class);

        $paginator = FreightUnit::query()
            ->with('shipment')
            ->filterQuery($request, [
                'filters' => [
                    'shipment_id' => 'shipment_id',
                    'status' => 'status',
                    'route_code' => 'route_code',
                    'priority' => 'priority',
                    'unassigned' => fn ($q, $val) => filter_var($val, FILTER_VALIDATE_BOOLEAN)
                        ? $q->unassigned()
                        : $q,
                ],
                'sorts' => ['reference', 'weight_kg', 'pallets', 'route_code', 'status', 'created_at'],
                'searchable' => ['reference', 'description', 'route_code', 'shipment.reference'],
                'default_sort' => '-created_at',
            ])
            ->paginate(FreightUnit::resolvePerPage($request));

        return $this->paginatedResponse($paginator, FreightUnitResource::class);
    }
}
