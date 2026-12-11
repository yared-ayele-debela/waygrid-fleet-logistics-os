<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\ReportExportResource;
use App\Jobs\GenerateReportExportJob;
use App\Models\ReportExport;
use App\Services\ReportService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    use ApiResponder;

    private const ALLOWED_TYPES = ['utilization', 'on-time-rate', 'cost-breakdown', 'driver-ranking'];

    public function __construct(
        private readonly ReportService $reportService,
    ) {}

    public function utilization(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsView->value), 403);

        return $this->successResponse(
            $this->reportService->getUtilization(
                $request->query('from'),
                $request->query('to'),
                $this->normalizeRegion($request->query('region')),
            )
        );
    }

    public function onTimeRate(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsView->value), 403);

        return $this->successResponse(
            $this->reportService->getOnTimeRate(
                $request->query('from'),
                $request->query('to'),
                $this->normalizeRegion($request->query('region')),
            )
        );
    }

    public function costBreakdown(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsView->value), 403);

        return $this->successResponse(
            $this->reportService->getCostBreakdown(
                $request->query('from'),
                $request->query('to'),
                $this->normalizeRegion($request->query('region')),
            )
        );
    }

    public function driverRanking(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsView->value), 403);

        return $this->successResponse(
            $this->reportService->getDriverRanking(
                $request->integer('limit', 20),
                $this->normalizeRegion($request->query('region')),
            )
        );
    }

    public function exportsIndex(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsExport->value), 403);

        $exports = ReportExport::query()
            ->where('user_id', $request->user()->id)
            ->latest('created_at')
            ->limit(20)
            ->get();

        return $this->successResponse(ReportExportResource::collection($exports));
    }

    public function downloadExport(
        Request $request,
        ReportExport $export,
    ): StreamedResponse|JsonResponse {
        abort_unless($request->user()->can(PermissionName::ReportsExport->value), 403);
        abort_unless(
            $export->user_id === $request->user()->id || $request->user()->hasRole(UserRole::Admin->value),
            403,
        );

        if ($export->status !== 'completed') {
            return $this->errorResponse(
                message: 'This report export is not ready for download yet.',
                status: 409,
                code: 'EXPORT_NOT_READY',
            );
        }

        if (! Storage::disk('local')->exists($export->file_path)) {
            return $this->errorResponse(
                message: 'Generated export file could not be found on disk.',
                status: 404,
                code: 'EXPORT_FILE_NOT_FOUND',
            );
        }

        $filename = sprintf('waygrid-%s-%s.%s', $export->type, $export->created_at?->format('Ymd-His') ?? $export->public_id, $export->format);
        $contentType = $export->format === 'pdf' ? 'application/pdf' : 'text/csv; charset=UTF-8';

        return Storage::disk('local')->download($export->file_path, $filename, [
            'Content-Type' => $contentType,
        ]);
    }

    public function export(Request $request, string $type): JsonResponse
    {
        abort_unless($request->user()->can(PermissionName::ReportsExport->value), 403);

        if (! in_array($type, self::ALLOWED_TYPES, true)) {
            return $this->errorResponse(
                message: "Unsupported report type '{$type}'.",
                status: 422,
                code: 'INVALID_REPORT_TYPE',
            );
        }

        $validated = $request->validate([
            'format' => ['sometimes', 'in:csv,pdf'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'region' => ['nullable', 'in:EU,US'],
        ]);

        $format = $validated['format'] ?? 'csv';
        $region = $this->normalizeRegion($validated['region'] ?? $request->query('region'));
        $exportId = (string) Str::ulid();
        $filePath = "exports/{$type}_{$exportId}.{$format}";

        $export = ReportExport::create([
            'public_id' => $exportId,
            'user_id' => $request->user()->id,
            'type' => $type,
            'format' => $format,
            'region' => $region,
            'from_date' => $validated['from'] ?? null,
            'to_date' => $validated['to'] ?? null,
            'status' => 'queued',
            'file_path' => $filePath,
        ]);

        GenerateReportExportJob::dispatch(
            reportType: $type,
            format: $format,
            filePath: $filePath,
            from: $validated['from'] ?? null,
            to: $validated['to'] ?? null,
            requestedByUserId: $request->user()->id,
            reportExportId: $export->id,
            region: $region,
        );

        return $this->successResponse(new ReportExportResource($export), status: 202);
    }

    private function normalizeRegion(?string $region): ?string
    {
        return in_array($region, ['EU', 'US'], true) ? $region : null;
    }
}
