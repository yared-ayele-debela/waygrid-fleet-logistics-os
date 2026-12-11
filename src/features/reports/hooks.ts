import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reportsApi, type ReportExportType } from '@/api/reports';
import type { DateRange } from '@/types';

export const reportKeys = {
  all: ['reports'] as const,
  analytics: (range: DateRange, region: 'ALL' | 'EU' | 'US') =>
    [...reportKeys.all, 'analytics', range.from, range.to, range.label, region] as const,
  exports: () => [...reportKeys.all, 'exports'] as const,
};

export function useReportsAnalytics(range: DateRange, region: 'ALL' | 'EU' | 'US') {
  return useQuery({
    queryKey: reportKeys.analytics(range, region),
    queryFn: () => reportsApi.getAnalytics(range, region),
  });
}

export function useReportExports(enabled = true) {
  return useQuery({
    queryKey: reportKeys.exports(),
    queryFn: () => reportsApi.listExports(),
    enabled,
    refetchInterval: (query) => {
      const items = query.state.data ?? [];
      const hasPending = items.some(
        (item) => item.status === 'queued' || item.status === 'processing',
      );
      return hasPending ? 2_000 : false;
    },
  });
}

export function useQueueReportExport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      type,
      format,
      range,
      region,
    }: {
      type: ReportExportType;
      format: 'csv' | 'pdf';
      range?: DateRange;
      region?: 'ALL' | 'EU' | 'US';
    }) => reportsApi.queueExport(type, format, range, region),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.exports() });
    },
  });
}
