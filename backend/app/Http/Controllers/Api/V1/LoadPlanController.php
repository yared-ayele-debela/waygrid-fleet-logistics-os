<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoadPlan\AssignBayRequest;
use App\Http\Requests\LoadPlan\StoreLoadPlanRequest;
use App\Http\Requests\LoadPlan\UpdateLoadPlanRequest;
use App\Http\Resources\LoadPlanAssignmentResource;
use App\Http\Resources\LoadPlanResource;
use App\Models\LoadPlan;
use App\Models\LoadPlanAssignment;
use App\Models\Vehicle;
use App\Services\LoadPlanningService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LoadPlanController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly LoadPlanningService $loadPlanningService,
    ) {}

    public function vehicleBays(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $loadPlanId = $request->has('load_plan_id') ? $request->integer('load_plan_id') : null;

        return $this->successResponse(
            $this->loadPlanningService->getVehicleBays($vehicle, $loadPlanId)
        );
    }

    public function vehicleLoadPlans(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('viewAny', LoadPlan::class);

        $paginator = $vehicle->loadPlans()
            ->with(['shipment', 'creator', 'assignments.bay', 'assignments.freightUnit'])
            ->withCount('assignments')
            ->latest('updated_at')
            ->paginate(LoadPlan::resolvePerPage($request));

        return $this->paginatedResponse($paginator, LoadPlanResource::class);
    }

    public function vehicleGantt(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $bars = $this->loadPlanningService->getVehicleGantt(
            vehicle: $vehicle,
            from: $request->query('from'),
            to: $request->query('to'),
        );

        return $this->successResponse($bars, [
            'vehicle_plate' => $vehicle->plate,
            'count' => count($bars),
        ]);
    }

    public function store(StoreLoadPlanRequest $request): JsonResponse
    {
        $this->authorize('create', LoadPlan::class);

        $plan = $this->loadPlanningService->create($request->validated(), $request->user());

        return $this->createdResponse(new LoadPlanResource($plan));
    }

    public function show(LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('view', $loadPlan);

        $loadPlan->load(['vehicle.bayLayout', 'shipment', 'creator', 'assignments.bay', 'assignments.freightUnit']);

        return $this->successResponse(new LoadPlanResource($loadPlan));
    }

    public function update(UpdateLoadPlanRequest $request, LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('update', $loadPlan);

        $loadPlan->update($request->validated());

        return $this->successResponse(
            new LoadPlanResource($loadPlan->fresh()->load(['vehicle', 'shipment', 'assignments.bay', 'assignments.freightUnit']))
        );
    }

    public function destroy(LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('delete', $loadPlan);

        $loadPlan->delete();

        return $this->noContentResponse();
    }

    public function storeAssignment(AssignBayRequest $request, LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('update', $loadPlan);

        $assignment = $this->loadPlanningService->assignFreightUnit(
            plan: $loadPlan,
            freightUnitId: $request->integer('freight_unit_id'),
            bayId: $request->integer('bay_id'),
            sequence: $request->has('sequence') ? $request->integer('sequence') : null,
            actor: $request->user(),
        );

        return $this->createdResponse(new LoadPlanAssignmentResource($assignment));
    }

    public function destroyAssignment(
        Request $request,
        LoadPlan $loadPlan,
        LoadPlanAssignment $assignment,
    ): JsonResponse {
        $this->authorize('update', $loadPlan);
        abort_if($assignment->load_plan_id !== $loadPlan->id, 404);

        $this->loadPlanningService->removeAssignment($loadPlan, $assignment, $request->user());

        return $this->noContentResponse();
    }

    public function clear(Request $request, LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('update', $loadPlan);

        $cleared = $this->loadPlanningService->clear($loadPlan, $request->user());

        return $this->successResponse(new LoadPlanResource($cleared));
    }

    public function duplicate(Request $request, LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('create', LoadPlan::class);

        $request->validate([
            'vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
        ]);

        $cloned = $this->loadPlanningService->duplicate(
            plan: $loadPlan,
            actor: $request->user(),
            targetVehicleId: $request->has('vehicle_id') ? $request->integer('vehicle_id') : null,
        );

        return $this->createdResponse(new LoadPlanResource($cloned));
    }

    public function markLoaded(Request $request, LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('update', $loadPlan);

        $loaded = $this->loadPlanningService->markLoaded($loadPlan, $request->user());

        return $this->successResponse(new LoadPlanResource($loaded));
    }

    public function balance(LoadPlan $loadPlan): JsonResponse
    {
        $this->authorize('view', $loadPlan);

        return $this->successResponse($this->loadPlanningService->getBalance($loadPlan));
    }
}
