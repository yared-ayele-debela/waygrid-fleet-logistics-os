<?php

namespace App\Traits;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * Reusable query filtering, full-text search, and multi-column sorting trait.
 *
 * Supported query parameters:
 *   ?filter[status]=in_transit,delayed
 *   ?filter[depot_id]=1
 *   ?sort=-created_at,plate
 *   ?q=Rotterdam
 *   ?per_page=25
 */
trait QueryFilter
{
    /**
     * @param  array{
     *     filters?: array<string, string|callable>,
     *     sorts?: array<int, string>,
     *     searchable?: array<int, string>,
     *     default_sort?: string
     * }  $config
     */
    public function scopeFilterQuery(Builder $query, Request $request, array $config = []): Builder
    {
        $allowedFilters = $config['filters'] ?? [];
        $allowedSorts = $config['sorts'] ?? ['created_at', 'id'];
        $searchable = $config['searchable'] ?? [];
        $defaultSort = $config['default_sort'] ?? '-created_at';

        // 1. Structured filters: ?filter[field]=val1,val2
        $rawFilters = $request->input('filter', []);
        if (is_array($rawFilters)) {
            foreach ($rawFilters as $key => $value) {
                if ($value === null || $value === '' || ! array_key_exists($key, $allowedFilters)) {
                    continue;
                }

                $handler = $allowedFilters[$key];

                if (is_callable($handler)) {
                    $handler($query, $value);

                    continue;
                }

                $column = (string) $handler;
                $values = is_array($value)
                    ? $value
                    : array_values(array_filter(array_map('trim', explode(',', (string) $value)), fn ($v) => $v !== ''));

                if (count($values) === 1) {
                    if (strtolower($values[0]) === 'null') {
                        $query->whereNull($column);
                    } elseif (strtolower($values[0]) === 'not_null') {
                        $query->whereNotNull($column);
                    } else {
                        $query->where($column, $values[0]);
                    }
                } elseif (count($values) > 1) {
                    $query->whereIn($column, $values);
                }
            }
        }

        // 2. Search: ?q=keyword (supports dot-notation relations e.g. driver.user.name)
        $searchTerm = trim((string) $request->input('q', ''));
        if ($searchTerm !== '' && count($searchable) > 0) {
            $query->where(function (Builder $sub) use ($searchable, $searchTerm): void {
                foreach ($searchable as $column) {
                    if (str_contains($column, '.')) {
                        $segments = explode('.', $column);
                        $field = array_pop($segments);
                        $relation = implode('.', $segments);

                        $sub->orWhereHas($relation, function (Builder $relQuery) use ($field, $searchTerm): void {
                            $relQuery->where($field, 'like', "%{$searchTerm}%");
                        });
                    } else {
                        $sub->orWhere($column, 'like', "%{$searchTerm}%");
                    }
                }
            });
        }

        // 3. Sorting: ?sort=-created_at,plate
        $sortParam = (string) $request->input('sort', $defaultSort);
        $appliedSort = false;
        foreach (array_filter(array_map('trim', explode(',', $sortParam))) as $sortField) {
            $direction = str_starts_with($sortField, '-') ? 'desc' : 'asc';
            $column = ltrim($sortField, '-+');

            if (in_array($column, $allowedSorts, true)) {
                $query->orderBy($column, $direction);
                $appliedSort = true;
            }
        }

        if (! $appliedSort && $defaultSort !== '') {
            $direction = str_starts_with($defaultSort, '-') ? 'desc' : 'asc';
            $column = ltrim($defaultSort, '-+');
            $query->orderBy($column, $direction);
        }

        return $query;
    }

    public static function resolvePerPage(Request $request): int
    {
        $default = (int) config('haulora.pagination.default_per_page', 15);
        $max = (int) config('haulora.pagination.max_per_page', 100);
        $requested = (int) $request->integer('per_page', $default);

        return max(1, min($requested, $max));
    }
}
