import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { SkeletonTable } from './Skeleton';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

export interface TableFilterOption {
  label: string;
  value: string;
}

export interface TableFilterConfig<T> {
  key: string;
  label: string;
  options: TableFilterOption[];
  predicate: (row: T, selectedValue: string) => boolean;
}

export interface SortState {
  key: string;
  direction: 'asc' | 'desc';
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  searchPredicate?: (row: T, query: string) => boolean;
  filters?: TableFilterConfig<T>[];
  pageSize?: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  toolbarExtra?: ReactNode;
  initialSort?: SortState;
  className?: string;
  /** Optional server-side pagination/filter/sort controls */
  manualMode?: boolean;
  totalCount?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  searchValue?: string;
  onSearchChange?: (query: string) => void;
  filterValues?: Record<string, string>;
  onFilterChange?: (next: Record<string, string>) => void;
  sortState?: SortState | null;
  onSortChange?: (next: SortState | null) => void;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  searchPlaceholder = 'Search records...',
  searchPredicate,
  filters = [],
  pageSize = 10,
  loading = false,
  error = null,
  onRetry,
  onRowClick,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  toolbarExtra,
  initialSort,
  className,
  manualMode = false,
  totalCount,
  currentPage,
  onPageChange,
  searchValue,
  onSearchChange,
  filterValues: controlledFilters,
  onFilterChange,
  sortState: controlledSort,
  onSortChange,
}: DataTableProps<T>) {
  const [internalSearch, setInternalSearch] = useState('');
  const [internalFilters, setInternalFilters] = useState<Record<string, string>>({});
  const [internalSort, setInternalSort] = useState<SortState | null>(initialSort ?? null);
  const [internalPage, setInternalPage] = useState(1);

  const search = manualMode && searchValue !== undefined ? searchValue : internalSearch;
  const filterValues =
    manualMode && controlledFilters !== undefined ? controlledFilters : internalFilters;
  const sort = manualMode && controlledSort !== undefined ? controlledSort : internalSort;
  const page = manualMode && currentPage !== undefined ? currentPage : internalPage;

  const setSearch = (next: string) => {
    if (manualMode && onSearchChange) {
      onSearchChange(next);
      onPageChange?.(1);
    } else {
      setInternalSearch(next);
      setInternalPage(1);
    }
  };

  const setFilter = (key: string, value: string) => {
    const next = { ...filterValues, [key]: value };
    if (manualMode && onFilterChange) {
      onFilterChange(next);
      onPageChange?.(1);
    } else {
      setInternalFilters(next);
      setInternalPage(1);
    }
  };

  const setPage = (nextPage: number) => {
    if (manualMode && onPageChange) {
      onPageChange(nextPage);
    } else {
      setInternalPage(nextPage);
    }
  };

  const filteredData = useMemo(() => {
    if (manualMode) return data;

    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      if (q) {
        if (searchPredicate) {
          if (!searchPredicate(row, q)) return false;
        } else {
          const serialized = JSON.stringify(row).toLowerCase();
          if (!serialized.includes(q)) return false;
        }
      }

      for (const filter of filters) {
        const selected = filterValues[filter.key];
        if (selected && selected !== 'all' && !filter.predicate(row, selected)) {
          return false;
        }
      }

      return true;
    });
  }, [manualMode, data, search, searchPredicate, filters, filterValues]);

  const sortedData = useMemo(() => {
    if (manualMode || !sort) return filteredData;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filteredData;

    return [...filteredData].sort((a, b) => {
      const valA = col.sortValue
        ? col.sortValue(a)
        : String((a as Record<string, unknown>)[col.key] ?? '');
      const valB = col.sortValue
        ? col.sortValue(b)
        : String((b as Record<string, unknown>)[col.key] ?? '');

      const cmp =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA).localeCompare(String(valB), undefined, { numeric: true });

      return sort.direction === 'asc' ? cmp : -cmp;
    });
  }, [manualMode, filteredData, sort, columns]);

  const effectiveTotal = manualMode ? (totalCount ?? data.length) : sortedData.length;
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    if (manualMode) return data;
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [manualMode, data, sortedData, safePage, pageSize]);

  const activeFilterCount = Object.values(filterValues).filter(
    (v) => v && v !== 'all',
  ).length;

  const toggleSort = (key: string) => {
    const computeNext = (prev: SortState | null): SortState | null => {
      if (!prev || prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      return null;
    };
    const next = computeNext(sort);
    if (manualMode && onSortChange) {
      onSortChange(next);
    } else {
      setInternalSort(next);
    }
  };

  const resetFilters = () => {
    if (manualMode) {
      onSearchChange?.('');
      onFilterChange?.({});
      onPageChange?.(1);
    } else {
      setInternalSearch('');
      setInternalFilters({});
      setInternalPage(1);
    }
  };

  if (loading) {
    return <SkeletonTable rows={Math.min(pageSize, 8)} columns={Math.min(columns.length, 7)} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  return (
    <div className={cn('haulora-card overflow-hidden', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="haulora-input rounded-full pl-9 pr-8 py-1.5"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {filters.map((filter) => (
            <select
              key={filter.key}
              aria-label={filter.label}
              value={filterValues[filter.key] ?? 'all'}
              onChange={(e) => setFilter(filter.key, e.target.value)}
              className="haulora-input w-auto rounded-full py-1.5 pr-8 text-xs font-medium"
            >
              <option value="all">All {filter.label}</option>
              {filter.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {(search || activeFilterCount > 0) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              Clear filters
            </button>
          )}
        </div>

        {toolbarExtra && <div className="flex items-center gap-2">{toolbarExtra}</div>}
      </div>

      {paginatedRows.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={
              emptyAction ??
              ((search || activeFilterCount > 0) ? (
                <button type="button" onClick={resetFilters} className="haulora-btn-secondary">
                  Reset Filters
                </button>
              ) : undefined)
            }
          />
        </div>
      ) : (
        <>
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                  {columns.map((col) => {
                    const isSorted = sort?.key === col.key;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        className={cn(
                          'px-4 py-3 whitespace-nowrap',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center',
                          col.className,
                        )}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className={cn(
                              'inline-flex items-center gap-1 font-semibold uppercase tracking-wider transition-colors hover:text-ink',
                              col.align === 'right' && 'flex-row-reverse',
                            )}
                          >
                            {col.header}
                            {isSorted ? (
                              sort.direction === 'asc' ? (
                                <ArrowUp className="h-3.5 w-3.5 text-brand-600" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5 text-brand-600" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {paginatedRows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      'transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-brand-50/50 dark:hover:bg-brand-950/30',
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3.5 align-middle text-ink',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center',
                          col.className,
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-subtle/30 px-4 py-3 text-xs text-muted">
            <p>
              Showing{' '}
              <span className="font-semibold text-ink">
                {effectiveTotal === 0 ? 0 : (safePage - 1) * pageSize + 1}
              </span>
              –
              <span className="font-semibold text-ink">
                {Math.min(safePage * pageSize, effectiveTotal)}
              </span>{' '}
              of <span className="font-semibold text-ink">{effectiveTotal}</span> records
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, safePage - 1))}
                disabled={safePage <= 1}
                aria-label="Previous page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-subtle disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2.5 font-medium text-ink">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                disabled={safePage >= totalPages}
                aria-label="Next page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-subtle disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
