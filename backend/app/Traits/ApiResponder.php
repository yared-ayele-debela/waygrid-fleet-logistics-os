<?php

namespace App\Traits;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\Json\ResourceCollection;

trait ApiResponder
{
    protected function successResponse(
        mixed $data,
        array $meta = [],
        int $status = 200,
    ): JsonResponse {
        if ($data instanceof ResourceCollection || $data instanceof JsonResource) {
            $resolved = $data->response()->getData(true);

            return response()->json([
                'data' => $resolved['data'] ?? $resolved,
                'meta' => array_merge($resolved['meta'] ?? [], $meta),
                'links' => $resolved['links'] ?? null,
            ], $status);
        }

        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'links' => null,
        ], $status);
    }

    protected function createdResponse(mixed $data, array $meta = []): JsonResponse
    {
        return $this->successResponse($data, $meta, 201);
    }

    protected function noContentResponse(): JsonResponse
    {
        return response()->json(null, 204);
    }

    /**
     * @param  class-string<JsonResource>  $resourceClass
     */
    protected function paginatedResponse(
        LengthAwarePaginator $paginator,
        string $resourceClass,
        array $extraMeta = [],
    ): JsonResponse {
        $collection = $resourceClass::collection($paginator);
        $payload = $collection->response()->getData(true);

        return response()->json([
            'data' => $payload['data'] ?? [],
            'meta' => array_merge($payload['meta'] ?? [
                'current_page' => $paginator->currentPage(),
                'from' => $paginator->firstItem(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'to' => $paginator->lastItem(),
                'total' => $paginator->total(),
            ], $extraMeta),
            'links' => $payload['links'] ?? [
                'first' => $paginator->url(1),
                'last' => $paginator->url($paginator->lastPage()),
                'prev' => $paginator->previousPageUrl(),
                'next' => $paginator->nextPageUrl(),
            ],
        ]);
    }

    protected function errorResponse(
        string $message,
        int $status = 400,
        string $code = 'BAD_REQUEST',
        array $errors = [],
    ): JsonResponse {
        $payload = [
            'message' => $message,
            'code' => $code,
            'status' => $status,
        ];

        if ($errors !== []) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $status);
    }
}
