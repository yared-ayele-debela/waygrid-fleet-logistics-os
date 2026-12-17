<?php

namespace App\Support;

use App\Models\Shipment;
use App\Models\ShipmentTrackingLink;
use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Centralized cache facade using O(1) namespace version counters.
 *
 * Works identically with Redis in production and the array store in tests
 * without relying on Cache::tags() or expensive Redis KEYS/SCAN sweeps.
 */
class FleetCache
{
    public const NS_DASHBOARD = 'dashboard';

    public const NS_TRACKING_LIVE = 'tracking_live';

    public const NS_REPORTS = 'reports';

    public const NS_FUEL = 'fuel_analytics';

    public const NS_MAINTENANCE = 'maintenance_analytics';

    public const NS_SETTINGS = 'settings';

    public const NS_REFERENCE = 'reference';

    private bool $suppressInvalidation = false;

    public function enabled(): bool
    {
        return (bool) config('haulora.cache.enabled', true);
    }

    public function ttl(string $namespace, int $fallback = 60): int
    {
        return max(1, (int) config("haulora.cache.ttl.{$namespace}", $fallback));
    }

    public function version(string $namespace): int
    {
        return (int) Cache::get($this->versionKey($namespace), 1);
    }

    /**
     * Remember a value inside a versioned namespace.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function remember(
        string $namespace,
        string $key,
        Closure $callback,
        ?int $ttlSeconds = null,
    ): mixed {
        if (! $this->enabled()) {
            return $callback();
        }

        $ttl = $ttlSeconds ?? $this->ttl($namespace);
        $namespacedKey = $this->namespacedKey($namespace, $key);

        return Cache::remember($namespacedKey, $ttl, $callback);
    }

    /**
     * Remember a value under an exact, non-versioned key (e.g. per-token public tracking payload).
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function rememberDirect(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        if (! $this->enabled()) {
            return $callback();
        }

        return Cache::remember("haulora:direct:{$key}", max(1, $ttlSeconds), $callback);
    }

    public function forgetDirect(string $key): void
    {
        Cache::forget("haulora:direct:{$key}");
    }

    /**
     * Run a callback (such as lazy default-row bootstrapping) without bumping namespace versions.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function withoutInvalidation(Closure $callback): mixed
    {
        $previous = $this->suppressInvalidation;
        $this->suppressInvalidation = true;

        try {
            return $callback();
        } finally {
            $this->suppressInvalidation = $previous;
        }
    }

    /**
     * Atomically invalidate one or more namespaces by bumping their version counter.
     */
    public function invalidate(string ...$namespaces): void
    {
        if ($this->suppressInvalidation) {
            return;
        }

        foreach (array_unique($namespaces) as $namespace) {
            $versionKey = $this->versionKey($namespace);

            // SETNX-style initialization: starts at version 2 (since reads default to 1),
            // otherwise atomically increments the existing counter.
            if (! Cache::add($versionKey, 2)) {
                Cache::increment($versionKey);
            }
        }
    }

    public function publicTrackingKey(string $token): string
    {
        return "public_track:payload:{$token}";
    }

    public function forgetPublicTrackingToken(string $token): void
    {
        $this->forgetDirect($this->publicTrackingKey($token));
    }

    public function forgetPublicTrackingForShipment(Shipment $shipment): void
    {
        $this->forgetPublicTrackingByShipmentId((int) $shipment->id);
    }

    public function forgetPublicTrackingByShipmentId(int $shipmentId): void
    {
        $tokens = ShipmentTrackingLink::query()
            ->where('shipment_id', $shipmentId)
            ->pluck('token');

        foreach ($tokens as $token) {
            if (is_string($token) && $token !== '') {
                $this->forgetPublicTrackingToken($token);
            }
        }
    }

    public function forgetPublicTrackingForVehicle(int $vehicleId): void
    {
        $tokens = Shipment::query()
            ->where('vehicle_id', $vehicleId)
            ->join('shipment_tracking_links', 'shipment_tracking_links.shipment_id', '=', 'shipments.id')
            ->where('shipment_tracking_links.is_active', true)
            ->pluck('shipment_tracking_links.token');

        foreach ($tokens as $token) {
            if (is_string($token) && $token !== '') {
                $this->forgetPublicTrackingToken($token);
            }
        }
    }

    public function invalidateDashboard(): void
    {
        $this->invalidate(self::NS_DASHBOARD);
    }

    public function invalidateTracking(): void
    {
        $this->invalidate(self::NS_TRACKING_LIVE);
    }

    public function invalidateReports(): void
    {
        $this->invalidate(self::NS_REPORTS);
    }

    public function invalidateFuel(): void
    {
        $this->invalidate(self::NS_FUEL, self::NS_DASHBOARD, self::NS_REPORTS);
    }

    public function invalidateMaintenance(): void
    {
        $this->invalidate(self::NS_MAINTENANCE, self::NS_REPORTS);
    }

    public function invalidateSettings(): void
    {
        $this->invalidate(self::NS_SETTINGS);
    }

    public function invalidateReference(): void
    {
        $this->invalidate(self::NS_REFERENCE);
    }

    /**
     * Build a deterministic cache key suffix from scalar or nested query parameters.
     *
     * @param  array<string, mixed>  $params
     */
    public static function keyFromParams(string $prefix, array $params): string
    {
        $normalized = self::normalizeParams($params);

        return $prefix.':'.md5((string) json_encode($normalized));
    }

    /**
     * @param  array<string|int, mixed>  $params
     * @return array<string|int, mixed>
     */
    private static function normalizeParams(array $params): array
    {
        ksort($params);

        $result = [];
        foreach ($params as $k => $v) {
            if (is_array($v)) {
                $result[$k] = self::normalizeParams($v);
            } elseif ($v === null || $v === '') {
                $result[$k] = 'all';
            } else {
                $result[$k] = (string) $v;
            }
        }

        return $result;
    }

    private function versionKey(string $namespace): string
    {
        return "haulora:ns:{$namespace}";
    }

    private function namespacedKey(string $namespace, string $key): string
    {
        $version = $this->version($namespace);

        return "haulora:{$namespace}:v{$version}:{$key}";
    }
}
