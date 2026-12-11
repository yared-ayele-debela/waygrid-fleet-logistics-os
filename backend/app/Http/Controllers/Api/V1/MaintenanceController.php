<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Maintenance\StoreMaintenanceScheduleRequest;
use App\Http\Requests\Maintenance\StoreWorkOrderRequest;
use App\Http\Requests\Maintenance\UpdateMaintenanceScheduleRequest;
use App\Http\Requests\Maintenance\UpdateWorkOrderRequest;
use App\Http\Resources\MaintenanceScheduleResource;
use App\Http\Resources\WorkOrderResource;
use App\Models\MaintenanceSchedule;
use App\Models\WorkOrder;
use App\Services\MaintenanceService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MaintenanceController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly MaintenanceService $maintenanceService,
    ) {}

    public function calendar(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::MaintenanceView->value), 403);

        return $this->successResponse(
            $this->maintenanceService->getCalendar($request->query('from'), $request->query('to'))
        );
    }

    public function reminders(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::MaintenanceView->value), 403);

        return $this->successResponse(
            MaintenanceScheduleResource::collection($this->maintenanceService->getReminders())
        );
    }

    public function costPerVehicle(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::MaintenanceView->value), 403);

        return $this->successResponse($this->maintenanceService->getCostPerVehicle());
    }

    // Work Orders apiResource
    public function workOrdersIndex(Request $request): JsonResponse
    {
        $this->authorize('viewAny', WorkOrder::class);

        return $this->paginatedResponse(
            $this->maintenanceService->listWorkOrders($request),
            WorkOrderResource::class,
        );
    }

    public function workOrdersStore(StoreWorkOrderRequest $request): JsonResponse
    {
        $this->authorize('create', WorkOrder::class);

        return $this->createdResponse(
            new WorkOrderResource($this->maintenanceService->createWorkOrder($request->validated()))
        );
    }

    public function workOrdersShow(WorkOrder $workOrder): JsonResponse
    {
        $this->authorize('view', $workOrder);

        return $this->successResponse(new WorkOrderResource($workOrder->load('vehicle')));
    }

    public function workOrdersUpdate(UpdateWorkOrderRequest $request, WorkOrder $workOrder): JsonResponse
    {
        $this->authorize('update', $workOrder);

        return $this->successResponse(
            new WorkOrderResource($this->maintenanceService->updateWorkOrder($workOrder, $request->validated()))
        );
    }

    public function workOrdersDestroy(WorkOrder $workOrder): JsonResponse
    {
        $this->authorize('delete', $workOrder);
        $workOrder->delete();

        return $this->noContentResponse();
    }

    // Maintenance Schedules apiResource
    public function schedulesIndex(Request $request): JsonResponse
    {
        $this->authorize('viewAny', MaintenanceSchedule::class);

        $paginator = MaintenanceSchedule::with('vehicle')
            ->filterQuery($request, [
                'filters' => ['vehicle_id' => 'vehicle_id', 'type' => 'type'],
                'sorts' => ['next_due_at', 'next_due_km', 'created_at'],
                'searchable' => ['type', 'vehicle.plate'],
                'default_sort' => 'next_due_at',
            ])
            ->paginate(MaintenanceSchedule::resolvePerPage($request));

        return $this->paginatedResponse($paginator, MaintenanceScheduleResource::class);
    }

    public function schedulesStore(StoreMaintenanceScheduleRequest $request): JsonResponse
    {
        $this->authorize('create', MaintenanceSchedule::class);

        return $this->createdResponse(
            new MaintenanceScheduleResource($this->maintenanceService->createSchedule($request->validated()))
        );
    }

    public function schedulesShow(MaintenanceSchedule $maintenanceSchedule): JsonResponse
    {
        $this->authorize('view', $maintenanceSchedule);

        return $this->successResponse(new MaintenanceScheduleResource($maintenanceSchedule->load('vehicle')));
    }

    public function schedulesUpdate(
        UpdateMaintenanceScheduleRequest $request,
        MaintenanceSchedule $maintenanceSchedule,
    ): JsonResponse {
        $this->authorize('update', $maintenanceSchedule);
        $maintenanceSchedule->update($request->validated());

        return $this->successResponse(new MaintenanceScheduleResource($maintenanceSchedule->fresh()->load('vehicle')));
    }

    public function schedulesDestroy(MaintenanceSchedule $maintenanceSchedule): JsonResponse
    {
        $this->authorize('delete', $maintenanceSchedule);
        $maintenanceSchedule->delete();

        return $this->noContentResponse();
    }
}
