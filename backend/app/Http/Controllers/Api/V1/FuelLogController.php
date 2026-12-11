<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Fuel\StoreFuelLogRequest;
use App\Http\Requests\Fuel\UpdateFuelLogRequest;
use App\Http\Resources\FuelLogResource;
use App\Models\FuelLog;
use App\Services\FuelService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FuelLogController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly FuelService $fuelService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', FuelLog::class);

        return $this->paginatedResponse(
            $this->fuelService->list($request),
            FuelLogResource::class,
        );
    }

    public function store(StoreFuelLogRequest $request): JsonResponse
    {
        $this->authorize('create', FuelLog::class);

        $log = $this->fuelService->create($request->validated());

        return $this->createdResponse(new FuelLogResource($log));
    }

    public function show(FuelLog $fuelLog): JsonResponse
    {
        $this->authorize('view', $fuelLog);

        return $this->successResponse(new FuelLogResource($fuelLog->load(['vehicle', 'driver.user'])));
    }

    public function update(UpdateFuelLogRequest $request, FuelLog $fuelLog): JsonResponse
    {
        $this->authorize('update', $fuelLog);
        $fuelLog->update($request->validated());

        return $this->successResponse(new FuelLogResource($fuelLog->fresh()->load(['vehicle', 'driver.user'])));
    }

    public function destroy(FuelLog $fuelLog): JsonResponse
    {
        $this->authorize('delete', $fuelLog);
        $fuelLog->delete();

        return $this->noContentResponse();
    }

    public function costPerKm(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::FuelView->value), 403);

        return $this->successResponse($this->fuelService->getCostPerKmTrend());
    }

    public function anomalies(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::FuelView->value), 403);

        $paginator = FuelLog::with(['vehicle', 'driver.user'])
            ->anomalies()
            ->latest('filled_at')
            ->paginate(FuelLog::resolvePerPage($request));

        return $this->paginatedResponse($paginator, FuelLogResource::class);
    }
}
