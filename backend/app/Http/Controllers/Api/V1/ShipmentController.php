<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\FreightUnit\StoreFreightUnitRequest;
use App\Http\Requests\FreightUnit\UpdateFreightUnitRequest;
use App\Http\Requests\Shipment\StoreProofOfDeliveryRequest;
use App\Http\Requests\Shipment\StoreShipmentRequest;
use App\Http\Requests\Shipment\UpdateShipmentRequest;
use App\Http\Requests\Shipment\UpdateShipmentStatusRequest;
use App\Http\Resources\FreightUnitResource;
use App\Http\Resources\LocationResource;
use App\Http\Resources\ProofOfDeliveryResource;
use App\Http\Resources\ShipmentDocumentResource;
use App\Http\Resources\ShipmentResource;
use App\Models\FreightUnit;
use App\Models\Location;
use App\Models\Shipment;
use App\Services\ShipmentService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShipmentController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly ShipmentService $shipmentService,
    ) {}

    public function locations(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Shipment::class);

        $paginator = Location::query()
            ->filterQuery($request, [
                'filters' => [
                    'region' => 'region',
                    'type' => 'type',
                ],
                'sorts' => ['name', 'city', 'country', 'region'],
                'searchable' => ['name', 'city', 'country', 'address'],
                'default_sort' => 'city',
            ])
            ->paginate(Location::resolvePerPage($request));

        return $this->paginatedResponse($paginator, LocationResource::class);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Shipment::class);

        $paginator = $this->shipmentService->list($request);

        return $this->paginatedResponse($paginator, ShipmentResource::class);
    }

    public function store(StoreShipmentRequest $request): JsonResponse
    {
        $this->authorize('create', Shipment::class);

        $shipment = $this->shipmentService->create($request->validated(), $request->user());

        return $this->createdResponse(new ShipmentResource($shipment));
    }

    public function show(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        $shipment->load([
            'origin',
            'destination',
            'vehicle.depot',
            'driver.user',
            'dispatcher',
            'freightUnits',
            'documents',
            'proofOfDelivery',
        ]);

        return $this->successResponse(new ShipmentResource($shipment));
    }

    public function update(UpdateShipmentRequest $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $updated = $this->shipmentService->update($shipment, $request->validated());

        return $this->successResponse(new ShipmentResource($updated));
    }

    public function destroy(Shipment $shipment): JsonResponse
    {
        $this->authorize('delete', $shipment);

        $shipment->delete();

        return $this->noContentResponse();
    }

    public function updateStatus(UpdateShipmentStatusRequest $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('updateStatus', $shipment);

        $updated = $this->shipmentService->updateStatus(
            shipment: $shipment,
            newStatus: $request->string('status')->toString(),
            actor: $request->user(),
            progressPercent: $request->has('progress_percent') ? $request->integer('progress_percent') : null,
            note: $request->input('note'),
        );

        return $this->successResponse(new ShipmentResource($updated));
    }

    public function timeline(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        $shipment->load(['dispatcher', 'driver.user', 'proofOfDelivery']);

        return $this->successResponse($this->shipmentService->getTimeline($shipment));
    }

    public function storeProofOfDelivery(
        StoreProofOfDeliveryRequest $request,
        Shipment $shipment,
    ): JsonResponse {
        $this->authorize('recordPod', $shipment);

        $pod = $this->shipmentService->recordProofOfDelivery(
            shipment: $shipment,
            data: $request->validated(),
            actor: $request->user(),
            signature: $request->file('signature'),
            photo: $request->file('photo'),
        );

        return $this->createdResponse(new ProofOfDeliveryResource($pod));
    }

    public function storeDocument(Request $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:200'],
            'type' => ['sometimes', 'string', 'max:48'],
            'size_kb' => ['sometimes', 'integer', 'min:0'],
            'file' => ['nullable', 'file', 'max:10240'],
        ]);

        $file = $request->file('file');
        $filePath = $file
            ? $file->store("documents/shipments/{$shipment->public_id}", 'public')
            : null;

        $document = $shipment->documents()->create([
            'name' => $validated['name'],
            'type' => $validated['type'] ?? 'Customs',
            'file_path' => $filePath,
            'size_kb' => $file ? (int) ceil($file->getSize() / 1024) : (int) ($validated['size_kb'] ?? 0),
        ]);

        return $this->createdResponse(new ShipmentDocumentResource($document));
    }

    // Nested apiResource /shipments/{shipment}/freight-units

    public function freightUnitsIndex(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        $units = $shipment->freightUnits()->orderBy('id')->get();

        return $this->successResponse(FreightUnitResource::collection($units));
    }

    public function freightUnitsStore(StoreFreightUnitRequest $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $unit = $this->shipmentService->addFreightUnit($shipment, $request->validated());

        return $this->createdResponse(new FreightUnitResource($unit));
    }

    public function freightUnitsShow(Shipment $shipment, FreightUnit $freightUnit): JsonResponse
    {
        $this->authorize('view', $shipment);
        abort_if($freightUnit->shipment_id !== $shipment->id, 404);

        return $this->successResponse(new FreightUnitResource($freightUnit));
    }

    public function freightUnitsUpdate(
        UpdateFreightUnitRequest $request,
        Shipment $shipment,
        FreightUnit $freightUnit,
    ): JsonResponse {
        $this->authorize('update', $shipment);
        abort_if($freightUnit->shipment_id !== $shipment->id, 404);

        $freightUnit->update($request->validated());

        return $this->successResponse(new FreightUnitResource($freightUnit->fresh()));
    }

    public function freightUnitsDestroy(Shipment $shipment, FreightUnit $freightUnit): JsonResponse
    {
        $this->authorize('update', $shipment);
        abort_if($freightUnit->shipment_id !== $shipment->id, 404);

        $freightUnit->delete();

        return $this->noContentResponse();
    }
}
