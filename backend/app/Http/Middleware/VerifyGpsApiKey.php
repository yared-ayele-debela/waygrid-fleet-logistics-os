<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyGpsApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $configuredKey = (string) config('haulora.gps_ingest_api_key', '');
        $providedKey = (string) ($request->header('X-GPS-API-Key') ?? $request->bearerToken() ?? '');

        if ($configuredKey === '' || ! hash_equals($configuredKey, $providedKey)) {
            return response()->json([
                'message' => 'Invalid or missing GPS ingest API key.',
                'code' => 'UNAUTHORIZED_DEVICE',
                'status' => 401,
            ], 401);
        }

        return $next($request);
    }
}
