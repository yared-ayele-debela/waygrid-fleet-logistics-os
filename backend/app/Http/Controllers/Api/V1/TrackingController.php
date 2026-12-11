<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tracking\IngestGpsPositionRequest;
use App\Http\Resources\GpsPositionResource;
use App\Models\Vehicle;
use App\Services\TrackingService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrackingController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly TrackingService $trackingService,
    ) {}

    public function vehicles(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::TrackingView->value), 403);

        return $this->successResponse($this->trackingService->getLiveVehicles());
    }

    public function history(Request $request, Vehicle $vehicle): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::TrackingView->value), 403);

        $points = $this->trackingService->getVehicleHistory(
            vehicle: $vehicle,
            from: $request->query('from'),
            to: $request->query('to'),
        );

        return $this->successResponse(GpsPositionResource::collection($points), [
            'vehicle_plate' => $vehicle->plate,
            'points_count' => $points->count(),
        ]);
    }

    public function ingestPosition(IngestGpsPositionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $items = isset($validated['positions']) ? $validated['positions'] : [$validated];

        $result = $this->trackingService->ingestPositions($items);

        return $this->createdResponse([
            'ingested_count' => $result['ingested_count'],
            'position' => $result['position'] ? new GpsPositionResource($result['position']) : null,
            'shipment_progress_percent' => $result['shipment_progress_percent'],
        ]);
    }
}
