<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Dispatch\AssignDispatchRequest;
use App\Http\Requests\Dispatch\MoveDispatchRequest;
use App\Http\Resources\DispatchAssignmentResource;
use App\Models\DispatchAssignment;
use App\Services\DispatchService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DispatchController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly DispatchService $dispatchService,
    ) {}

    public function board(): JsonResponse
    {
        $this->authorize('viewAny', DispatchAssignment::class);

        return $this->successResponse($this->dispatchService->getBoard());
    }

    public function assign(AssignDispatchRequest $request): JsonResponse
    {
        $this->authorize('manage', DispatchAssignment::class);

        $assignment = $this->dispatchService->assign(
            shipmentId: $request->integer('shipment_id'),
            driverId: $request->integer('driver_id'),
            vehicleId: $request->integer('vehicle_id'),
            actor: $request->user(),
        );

        return $this->successResponse(new DispatchAssignmentResource($assignment));
    }

    public function move(MoveDispatchRequest $request, DispatchAssignment $dispatch): JsonResponse
    {
        $this->authorize('manage', $dispatch);

        $updated = $this->dispatchService->move(
            assignment: $dispatch,
            targetStatus: $request->string('status')->toString(),
            actor: $request->user(),
        );

        return $this->successResponse(new DispatchAssignmentResource($updated));
    }

    public function resendToDriver(Request $request, DispatchAssignment $dispatch): JsonResponse
    {
        $this->authorize('manage', $dispatch);

        $updated = $this->dispatchService->resendToDriver($dispatch, $request->user());

        return $this->successResponse(new DispatchAssignmentResource($updated));
    }
}
