<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tracking\StoreGeofenceRequest;
use App\Http\Requests\Tracking\UpdateGeofenceRequest;
use App\Http\Resources\GeofenceResource;
use App\Models\Geofence;
use App\Support\FleetCache;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GeofenceController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Geofence::class);

        $payload = $this->cache->remember(
            FleetCache::NS_REFERENCE,
            FleetCache::keyFromParams('geofences', $request->query()),
            function () use ($request): array {
                $paginator = Geofence::query()
                    ->filterQuery($request, [
                        'filters' => ['type' => 'type'],
                        'sorts' => ['name', 'radius_m', 'created_at'],
                        'searchable' => ['name', 'type'],
                        'default_sort' => 'name',
                    ])
                    ->paginate(Geofence::resolvePerPage($request));

                return $this->paginatedResponse($paginator, GeofenceResource::class)->getData(true);
            },
        );

        return response()->json($payload);
    }

    public function store(StoreGeofenceRequest $request): JsonResponse
    {
        $this->authorize('create', Geofence::class);

        $geofence = Geofence::create($request->validated());

        return $this->createdResponse(new GeofenceResource($geofence));
    }

    public function show(Geofence $geofence): JsonResponse
    {
        $this->authorize('view', $geofence);

        return $this->successResponse(new GeofenceResource($geofence));
    }

    public function update(UpdateGeofenceRequest $request, Geofence $geofence): JsonResponse
    {
        $this->authorize('update', $geofence);

        $geofence->update($request->validated());

        return $this->successResponse(new GeofenceResource($geofence->fresh()));
    }

    public function destroy(Geofence $geofence): JsonResponse
    {
        $this->authorize('delete', $geofence);

        $geofence->delete();

        return $this->noContentResponse();
    }
}
