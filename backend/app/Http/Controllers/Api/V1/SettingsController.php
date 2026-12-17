<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\StoreDepotRequest;
use App\Http\Requests\Settings\StoreNotificationRuleRequest;
use App\Http\Requests\Settings\StoreUserRequest;
use App\Http\Requests\Settings\UpdateCompanySettingRequest;
use App\Http\Requests\Settings\UpdateDepotRequest;
use App\Http\Requests\Settings\UpdateIntegrationRequest;
use App\Http\Requests\Settings\UpdateNotificationRuleRequest;
use App\Http\Requests\Settings\UpdateUserRequest;
use App\Http\Requests\Settings\UpdateUserRoleRequest;
use App\Http\Resources\CompanySettingResource;
use App\Http\Resources\DepotResource;
use App\Http\Resources\IntegrationResource;
use App\Http\Resources\NotificationRuleResource;
use App\Http\Resources\UserResource;
use App\Models\Depot;
use App\Models\NotificationRule;
use App\Models\User;
use App\Services\SettingsService;
use App\Support\FleetCache;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly SettingsService $settingsService,
        private readonly FleetCache $cache,
    ) {}

    // Company settings
    public function showCompany(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsView->value), 403);

        return $this->successResponse(new CompanySettingResource($this->settingsService->getCompanySettings()));
    }

    public function updateCompany(UpdateCompanySettingRequest $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $updated = $this->settingsService->updateCompanySettings($request->validated());

        return $this->successResponse(new CompanySettingResource($updated));
    }

    // Depots CRUD
    public function depotsIndex(Request $request): JsonResponse
    {
        $payload = $this->cache->remember(
            FleetCache::NS_REFERENCE,
            FleetCache::keyFromParams('depots', $request->query()),
            function () use ($request): array {
                $paginator = Depot::withCount('vehicles')
                    ->filterQuery($request, [
                        'filters' => ['region' => 'region'],
                        'sorts' => ['name', 'code', 'city', 'capacity_trucks'],
                        'searchable' => ['name', 'code', 'city', 'country'],
                        'default_sort' => 'name',
                    ])
                    ->paginate(Depot::resolvePerPage($request));

                return $this->paginatedResponse($paginator, DepotResource::class)->getData(true);
            },
        );

        return response()->json($payload);
    }

    public function depotsStore(StoreDepotRequest $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $depot = Depot::create($request->validated());

        return $this->createdResponse(new DepotResource($depot));
    }

    public function depotsShow(Depot $depot): JsonResponse
    {
        return $this->successResponse(new DepotResource($depot->loadCount('vehicles')));
    }

    public function depotsUpdate(UpdateDepotRequest $request, Depot $depot): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);
        $depot->update($request->validated());

        return $this->successResponse(new DepotResource($depot->fresh()->loadCount('vehicles')));
    }

    public function depotsDestroy(Request $request, Depot $depot): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);
        $depot->delete();

        return $this->noContentResponse();
    }

    // Users CRUD + role assignment
    public function usersIndex(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsView->value), 403);

        $paginator = User::with('roles')
            ->filterQuery($request, [
                'filters' => ['role' => 'role'],
                'sorts' => ['name', 'email', 'role', 'created_at'],
                'searchable' => ['name', 'email'],
                'default_sort' => 'name',
            ])
            ->paginate(User::resolvePerPage($request));

        return $this->paginatedResponse($paginator, UserResource::class);
    }

    public function usersStore(StoreUserRequest $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $user = $this->settingsService->createUser($request->validated());

        return $this->createdResponse(new UserResource($user));
    }

    public function usersShow(Request $request, User $user): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsView->value), 403);

        return $this->successResponse(new UserResource($user->load('roles', 'permissions')));
    }

    public function usersUpdate(UpdateUserRequest $request, User $user): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        return $this->successResponse(new UserResource($this->settingsService->updateUser($user, $request->validated())));
    }

    public function usersUpdateRole(UpdateUserRoleRequest $request, User $user): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $updated = $this->settingsService->updateUserRole(
            user: $user,
            role: $request->string('role')->toString(),
            actor: $request->user(),
        );

        return $this->successResponse(new UserResource($updated));
    }

    public function usersDestroy(Request $request, User $user): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        if ($user->id === $request->user()->id) {
            return $this->errorResponse(
                message: 'You cannot delete your own authenticated account.',
                status: 422,
                code: 'CANNOT_DELETE_SELF',
            );
        }

        $user->delete();

        return $this->noContentResponse();
    }

    // Notification Rules CRUD
    public function notificationRulesIndex(Request $request): JsonResponse
    {
        $query = NotificationRule::query();
        if (! $request->user()->can(PermissionName::SettingsView->value)) {
            $query->where('user_id', $request->user()->id);
        }

        $paginator = $query
            ->filterQuery($request, [
                'filters' => ['event' => 'event', 'channel' => 'channel', 'user_id' => 'user_id'],
                'sorts' => ['event', 'channel', 'created_at'],
                'searchable' => ['event', 'channel'],
                'default_sort' => 'event',
            ])
            ->paginate(NotificationRule::resolvePerPage($request));

        return $this->paginatedResponse($paginator, NotificationRuleResource::class);
    }

    public function notificationRulesStore(StoreNotificationRuleRequest $request): JsonResponse
    {
        $data = $request->validated();
        $rule = NotificationRule::updateOrCreate(
            [
                'user_id' => $data['user_id'] ?? $request->user()->id,
                'event' => $data['event'],
                'channel' => $data['channel'],
            ],
            ['enabled' => $data['enabled'] ?? true]
        );

        return $this->createdResponse(new NotificationRuleResource($rule));
    }

    public function notificationRulesShow(NotificationRule $notificationRule): JsonResponse
    {
        return $this->successResponse(new NotificationRuleResource($notificationRule));
    }

    public function notificationRulesUpdate(
        UpdateNotificationRuleRequest $request,
        NotificationRule $notificationRule,
    ): JsonResponse {
        $notificationRule->update($request->validated());

        return $this->successResponse(new NotificationRuleResource($notificationRule->fresh()));
    }

    public function notificationRulesDestroy(NotificationRule $notificationRule): JsonResponse
    {
        $notificationRule->delete();

        return $this->noContentResponse();
    }

    // Third-Party Integrations (encrypted credentials + sync jobs)
    public function integrationsIndex(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsView->value), 403);

        return $this->successResponse(
            IntegrationResource::collection($this->settingsService->listIntegrations())
        );
    }

    public function integrationsUpdate(UpdateIntegrationRequest $request, string $provider): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $updated = $this->settingsService->updateIntegration(
            provider: $provider,
            data: $request->validated(),
            actor: $request->user(),
        );

        return $this->successResponse(new IntegrationResource($updated));
    }

    public function integrationsSync(Request $request, string $provider): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::SettingsManage->value), 403);

        $integration = $this->settingsService->triggerIntegrationSync($provider, $request->user());

        return $this->successResponse(new IntegrationResource($integration));
    }
}
