import { useMutation, useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/api/reports';
import type { DateRange } from '@/types';

export const reportKeys = {
  all: ['reports'] as const,
  analytics: (range: DateRange, region: 'ALL' | 'EU' | 'US') =>
    [...reportKeys.all, 'analytics', range.from, range.to, range.label, region] as const,
};

export function useReportsAnalytics(range: DateRange, region: 'ALL' | 'EU' | 'US') {
  return useQuery({
    queryKey: reportKeys.analytics(range, region),
    queryFn: () => reportsApi.getAnalytics(range, region),
  });
}

export function useQueueReportExport() {
  return useMutation({
    mutationFn: ({
      type,
      format,
      range,
    }: {
      type: 'utilization' | 'on-time-rate' | 'cost-breakdown' | 'driver-ranking';
      format: 'csv' | 'pdf';
      range?: DateRange;
    }) => reportsApi.queueExport(type, format, range),
  });
}
