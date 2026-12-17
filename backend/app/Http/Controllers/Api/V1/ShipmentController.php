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
use App\Models\ShipmentDocument;
use App\Services\ShipmentService;
use App\Support\FleetCache;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ShipmentController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly ShipmentService $shipmentService,
        private readonly FleetCache $cache,
    ) {}

    public function locations(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Shipment::class);

        $payload = $this->cache->remember(
            FleetCache::NS_REFERENCE,
            FleetCache::keyFromParams('locations', $request->query()),
            function () use ($request): array {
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

                return $this->paginatedResponse($paginator, LocationResource::class)->getData(true);
            },
        );

        return response()->json($payload);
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
            'activeTrackingLink',
            'stops',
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
            'file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,csv', 'max:10240'],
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

    public function downloadDocument(
        Request $request,
        Shipment $shipment,
        ShipmentDocument $document,
    ): StreamedResponse|JsonResponse {
        $this->authorize('view', $shipment);
        abort_if($document->shipment_id !== $shipment->id, 404);

        if (! $document->file_path || ! Storage::disk('public')->exists($document->file_path)) {
            return $this->errorResponse('Shipment document file is not available for download.', 404, 'FILE_NOT_FOUND');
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
