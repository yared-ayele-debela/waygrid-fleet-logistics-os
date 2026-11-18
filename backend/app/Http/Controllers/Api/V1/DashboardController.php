<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityResource;
use App\Http\Resources\AlertResource;
use App\Services\DashboardService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly DashboardService $dashboardService,
    ) {}

    public function kpis(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::DashboardView->value), 403);

        $days = max(1, min(365, $request->integer('days', 30)));
        $region = $this->normalizeRegion($request->query('region'));

        return $this->successResponse($this->dashboardService->getKpis($days, $region));
    }

    public function shipmentsByStatus(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::DashboardView->value), 403);

        $region = $this->normalizeRegion($request->query('region'));

        return $this->successResponse($this->dashboardService->getShipmentsByStatus($region));
    }

    public function weeklyShipments(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::DashboardView->value), 403);

        $region = $this->normalizeRegion($request->query('region'));

        return $this->successResponse($this->dashboardService->getWeeklyShipments($region));
    }

    public function activity(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::DashboardView->value), 403);

        $items = $this->dashboardService->getRecentActivity($request->integer('limit', 15));

        return $this->successResponse(ActivityResource::collection($items));
    }

    public function alerts(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::DashboardView->value), 403);

        $items = $this->dashboardService->getOpenAlerts($request->integer('limit', 15));

        return $this->successResponse(AlertResource::collection($items));
    }

    private function normalizeRegion(?string $region): ?string
    {
        return in_array($region, ['EU', 'US'], true) ? $region : null;
    }
}
