<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Jobs\GenerateReportExportJob;
use App\Services\ReportService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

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
        ]);

        $format = $validated['format'] ?? 'csv';
        $exportId = (string) Str::ulid();
        $filePath = "exports/{$type}_{$exportId}.{$format}";

        GenerateReportExportJob::dispatch(
            reportType: $type,
            format: $format,
            filePath: $filePath,
            from: $validated['from'] ?? null,
            to: $validated['to'] ?? null,
            requestedByUserId: $request->user()->id,
        );

        return $this->successResponse([
            'export_id' => $exportId,
            'type' => $type,
            'format' => $format,
            'status' => 'queued',
            'file_path' => $filePath,
        ], status: 202);
    }

    private function normalizeRegion(?string $region): ?string
    {
        return in_array($region, ['EU', 'US'], true) ? $region : null;
    }
}
