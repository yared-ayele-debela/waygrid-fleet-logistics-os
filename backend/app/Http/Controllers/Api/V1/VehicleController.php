<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vehicle\StoreVehicleDocumentRequest;
use App\Http\Requests\Vehicle\StoreVehicleRequest;
use App\Http\Requests\Vehicle\UpdateVehicleRequest;
use App\Http\Resources\FuelLogResource;
use App\Http\Resources\ShipmentResource;
use App\Http\Resources\VehicleDocumentResource;
use App\Http\Resources\VehicleResource;
use App\Http\Resources\WorkOrderResource;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Services\VehicleService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class VehicleController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly VehicleService $vehicleService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Vehicle::class);

        $paginator = $this->vehicleService->list($request);

        return $this->paginatedResponse($paginator, VehicleResource::class);
    }

    public function store(StoreVehicleRequest $request): JsonResponse
    {
        $this->authorize('create', Vehicle::class);

        $vehicle = $this->vehicleService->create($request->validated());

        return $this->createdResponse(new VehicleResource($vehicle));
    }

    public function show(Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $vehicle->load(['depot', 'currentDriver.user', 'latestPosition', 'documents', 'maintenanceSchedules']);

        return $this->successResponse(new VehicleResource($vehicle));
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('update', $vehicle);

        $updated = $this->vehicleService->update($vehicle, $request->validated());

        return $this->successResponse(new VehicleResource($updated));
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        $this->authorize('delete', $vehicle);

        $this->vehicleService->delete($vehicle);

        return $this->noContentResponse();
    }

    public function documents(Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $docs = $vehicle->documents()->orderBy('expires_at')->get();

        return $this->successResponse(VehicleDocumentResource::collection($docs));
    }

    public function storeDocument(StoreVehicleDocumentRequest $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('update', $vehicle);

        $document = $this->vehicleService->storeDocument(
            $vehicle,
            $request->validated(),
            $request->file('file'),
        );

        return $this->createdResponse(new VehicleDocumentResource($document));
    }

    public function downloadDocument(
        Request $request,
        Vehicle $vehicle,
        VehicleDocument $document,
    ): StreamedResponse|JsonResponse {
        $this->authorize('view', $vehicle);
        abort_if($document->vehicle_id !== $vehicle->id, 404);

        if (! $document->file_path || ! Storage::disk('public')->exists($document->file_path)) {
            return $this->errorResponse('Document file is not available for download.', 404, 'FILE_NOT_FOUND');
        }

        $extension = pathinfo($document->file_path, PATHINFO_EXTENSION);
        $baseName = $document->name ?: basename($document->file_path);
        $downloadName = $extension && ! str_ends_with(strtolower($baseName), '.'.strtolower($extension))
            ? "{$baseName}.{$extension}"
            : $baseName;

        if ($request->boolean('inline')) {
            return Storage::disk('public')->response($document->file_path, $downloadName);
        }

        return Storage::disk('public')->download($document->file_path, $downloadName);
    }

    public function trips(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $paginator = $vehicle->shipments()
            ->with(['origin', 'destination', 'driver.user'])
            ->withCount('freightUnits')
            ->latest('scheduled_start')
            ->paginate(Vehicle::resolvePerPage($request));

        return $this->paginatedResponse($paginator, ShipmentResource::class);
    }

    public function maintenance(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $paginator = $vehicle->workOrders()
            ->latest('opened_at')
            ->paginate(Vehicle::resolvePerPage($request));

        return $this->paginatedResponse($paginator, WorkOrderResource::class);
    }

    public function fuel(Request $request, Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        $paginator = $vehicle->fuelLogs()
            ->with('driver.user')
            ->latest('filled_at')
            ->paginate(Vehicle::resolvePerPage($request));

        return $this->paginatedResponse($paginator, FuelLogResource::class);
    }

    public function telemetry(Vehicle $vehicle): JsonResponse
    {
        $this->authorize('view', $vehicle);

        return $this->successResponse($this->vehicleService->getTelemetry($vehicle));
    }
}
