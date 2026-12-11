<?php

namespace App\Jobs;

use App\Exports\ReportArrayExport;
use App\Models\ReportExport;
use App\Models\User;
use App\Services\ReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Maatwebsite\Excel\Excel as ExcelFormat;
use Maatwebsite\Excel\Facades\Excel;
use Throwable;

class GenerateReportExportJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 3;

    public function __construct(
        public readonly string $reportType,
        public readonly string $format,
        public readonly string $filePath,
        public readonly ?string $from,
        public readonly ?string $to,
        public readonly int $requestedByUserId,
        public readonly ?int $reportExportId = null,
        public readonly ?string $region = null,
    ) {}

    public function handle(ReportService $reportService): void
    {
        $export = $this->resolveExportRecord();
        $export?->update([
            'status' => 'processing',
            'error_message' => null,
        ]);

        $table = $reportService->buildTabularExport(
            $this->reportType,
            $this->from,
            $this->to,
            $this->region,
        );

        if ($this->format === 'csv') {
            Excel::store(
                new ReportArrayExport($table['headings'], $table['rows']),
                $this->filePath,
                'local',
                ExcelFormat::CSV,
            );
        } else {
            $pdf = Pdf::loadView('reports.pdf', [
                'title' => $table['title'],
                'headings' => $table['headings'],
                'rows' => $table['rows'],
                'from' => $this->from ?? now()->subDays(30)->toDateString(),
                'to' => $this->to ?? now()->toDateString(),
                'generatedAt' => now()->toDateTimeString().' UTC',
            ]);

            Storage::disk('local')->put($this->filePath, $pdf->output());
        }

        $export?->update([
            'status' => 'completed',
            'completed_at' => now(),
            'error_message' => null,
        ]);

        $user = User::find($this->requestedByUserId);
        if ($user) {
            activity('reports')
                ->causedBy($user)
                ->withProperties([
                    'type' => $this->reportType,
                    'format' => $this->format,
                    'file_path' => $this->filePath,
                    'report_export_id' => $export?->id,
                ])
                ->log("Generated {$this->reportType} report export ({$this->format})");
        }
    }

    public function failed(?Throwable $exception): void
    {
        $export = $this->resolveExportRecord();
        $export?->update([
            'status' => 'failed',
            'error_message' => $exception?->getMessage() ?? 'Report export job failed.',
        ]);
    }

    private function resolveExportRecord(): ?ReportExport
    {
        if ($this->reportExportId !== null) {
            return ReportExport::find($this->reportExportId);
        }

        return ReportExport::where('file_path', $this->filePath)->latest('id')->first();
    }
}
