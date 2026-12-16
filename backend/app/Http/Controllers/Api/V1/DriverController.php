<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\StoreDriverRequest;
use App\Http\Requests\Driver\UpdateDriverRequest;
use App\Http\Resources\DriverResource;
use App\Http\Resources\DriverViolationResource;
use App\Http\Resources\ShipmentResource;
use App\Models\Driver;
use App\Models\DriverViolation;
use App\Services\DriverService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DriverController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly DriverService $driverService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Driver::class);

        $paginator = $this->driverService->list($request);

        return $this->paginatedResponse($paginator, DriverResource::class);
    }

    public function store(StoreDriverRequest $request): JsonResponse
    {
        $this->authorize('create', Driver::class);

        $driver = $this->driverService->create($request->validated());

        return $this->createdResponse(new DriverResource($driver));
    }

    public function show(Driver $driver): JsonResponse
    {
        $this->authorize('view', $driver);

        $driver->load(['user', 'depot', 'currentVehicle']);
        $this->driverService->loadPerformanceAggregates($driver);

        return $this->successResponse(new DriverResource($driver));
    }

    public function update(UpdateDriverRequest $request, Driver $driver): JsonResponse
    {
        $this->authorize('update', $driver);

        $updated = $this->driverService->update($driver, $request->validated());

        return $this->successResponse(new DriverResource($updated));
    }

    public function destroy(Driver $driver): JsonResponse
    {
        $this->authorize('delete', $driver);

        $this->driverService->delete($driver);

        return $this->noContentResponse();
    }

    public function trips(Request $request, Driver $driver): JsonResponse
    {
        $this->authorize('view', $driver);

        $paginator = $driver->shipments()
            ->with(['origin', 'destination', 'vehicle'])
            ->withCount('freightUnits')
            ->latest('scheduled_start')
            ->paginate(Driver::resolvePerPage($request));

        return $this->paginatedResponse($paginator, ShipmentResource::class);
    }

    public function hoursOfService(Driver $driver): JsonResponse
    {
        $this->authorize('view', $driver);

        return $this->successResponse($this->driverService->getHoursOfService($driver));
    }

    public function violations(Driver $driver): JsonResponse
    {
        $this->authorize('view', $driver);

        $violations = $driver->violations()->latest('occurred_at')->get();

        return $this->successResponse(DriverViolationResource::collection($violations));
    }

    public function resolveViolation(Request $request, Driver $driver, DriverViolation $violation): JsonResponse
    {
        $this->authorize('update', $driver);
        abort_if($violation->driver_id !== $driver->id, 404);

        $resolved = $this->driverService->resolveViolation($driver, $violation, $request->user());

        return $this->successResponse(new DriverViolationResource($resolved));
    }
}
