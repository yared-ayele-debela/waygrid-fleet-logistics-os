<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Tracking\PublicSubscribeTrackingRequest;
use App\Http\Resources\ShipmentNotificationSubscriptionResource;
use App\Models\ShipmentDocument;
use App\Models\ShipmentNotificationSubscription;
use App\Services\PublicTrackingService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicTrackingController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly PublicTrackingService $publicTrackingService,
    ) {}

    /**
     * Public unauthenticated live tracking view for /track/{token}.
     */
    public function show(string $token): JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token, withRelations: false);
        $payload = $this->publicTrackingService->getPublicPayload($link, recordView: true);

        return $this->successResponse($payload);
    }

    /**
     * Download or preview Bill of Lading (BOL) without login.
     * Streams uploaded BOL file if available (unless ?generated=1), otherwise generates an official PDF BOL.
     */
    public function downloadBol(Request $request, string $token): Response|StreamedResponse|JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        if (! $link->allow_documents) {
            return $this->errorResponse('Document downloads are disabled for this tracking link.', 403, 'DOCUMENTS_DISABLED');
        }

        $shipment = $link->shipment;

        if (! $request->boolean('generated')) {
            /** @var ShipmentDocument|null $uploadedBol */
            $uploadedBol = $shipment->documents
                ->first(fn (ShipmentDocument $d) => strtoupper($d->type) === 'BOL'
                    && ! empty($d->file_path)
                    && Storage::disk('public')->exists($d->file_path));

            if ($uploadedBol) {
                $downloadName = $this->resolveDownloadFilename($uploadedBol);

                return $request->boolean('inline')
                    ? Storage::disk('public')->response($uploadedBol->file_path, $downloadName)
                    : Storage::disk('public')->download($uploadedBol->file_path, $downloadName);
            }
        }

        $pdf = $this->publicTrackingService->generateBolPdf($shipment);
        $fileName = "BOL-{$shipment->reference}.pdf";

        return $request->boolean('inline')
            ? $pdf->stream($fileName)
            : $pdf->download($fileName);
    }

    /**
     * Download or preview Proof of Delivery (POD) without login.
     */
    public function downloadPod(Request $request, string $token): Response|StreamedResponse|JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        if (! $link->allow_documents) {
            return $this->errorResponse('Document downloads are disabled for this tracking link.', 403, 'DOCUMENTS_DISABLED');
        }

        $shipment = $link->shipment;

        if ($shipment->proofOfDelivery) {
            $pdf = $this->publicTrackingService->generatePodPdf($shipment);
            $fileName = "POD-{$shipment->reference}.pdf";

            return $request->boolean('inline')
                ? $pdf->stream($fileName)
                : $pdf->download($fileName);
        }

        /** @var ShipmentDocument|null $uploadedPod */
        $uploadedPod = $shipment->documents
            ->first(fn (ShipmentDocument $d) => strtoupper($d->type) === 'POD'
                && ! empty($d->file_path)
                && Storage::disk('public')->exists($d->file_path));

        if ($uploadedPod) {
            $downloadName = $this->resolveDownloadFilename($uploadedPod);

            return $request->boolean('inline')
                ? Storage::disk('public')->response($uploadedPod->file_path, $downloadName)
                : Storage::disk('public')->download($uploadedPod->file_path, $downloadName);
        }

        return $this->errorResponse('Proof of Delivery is not available yet for this shipment.', 404, 'POD_NOT_AVAILABLE');
    }

    /**
     * Download a specific customer-visible shipment document (BOL, POD, Packing List) without login.
     */
    public function downloadDocument(
        Request $request,
        string $token,
        string $documentPublicId,
    ): StreamedResponse|JsonResponse {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        if (! $link->allow_documents) {
            return $this->errorResponse('Document downloads are disabled for this tracking link.', 403, 'DOCUMENTS_DISABLED');
        }

        /** @var ShipmentDocument|null $document */
        $document = $link->shipment->documents
            ->firstWhere('public_id', $documentPublicId);

        if (! $document || ! in_array($document->type, PublicTrackingService::PUBLIC_DOCUMENT_TYPES, true)) {
            return $this->errorResponse('Document not found or not available publicly.', 404, 'DOCUMENT_NOT_FOUND');
        }

        if (! $document->file_path || ! Storage::disk('public')->exists($document->file_path)) {
            return $this->errorResponse('Document file is not available for download.', 404, 'FILE_NOT_FOUND');
        }

        $downloadName = $this->resolveDownloadFilename($document);

        return $request->boolean('inline')
            ? Storage::disk('public')->response($document->file_path, $downloadName)
            : Storage::disk('public')->download($document->file_path, $downloadName);
    }

    /**
     * Serve POD signature image publicly via tracking token.
     */
    public function podSignature(string $token): StreamedResponse|JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        if (! $link->allow_documents) {
            return $this->errorResponse('Document access is disabled for this tracking link.', 403, 'DOCUMENTS_DISABLED');
        }

        $pod = $link->shipment->proofOfDelivery;
        if (! $pod || ! $pod->signature_path || ! Storage::disk('public')->exists($pod->signature_path)) {
            return $this->errorResponse('POD signature image is not available.', 404, 'FILE_NOT_FOUND');
        }

        return Storage::disk('public')->response($pod->signature_path);
    }

    /**
     * Serve POD delivery photo publicly via tracking token.
     */
    public function podPhoto(string $token): StreamedResponse|JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        if (! $link->allow_documents) {
            return $this->errorResponse('Document access is disabled for this tracking link.', 403, 'DOCUMENTS_DISABLED');
        }

        $pod = $link->shipment->proofOfDelivery;
        if (! $pod || ! $pod->photo_path || ! Storage::disk('public')->exists($pod->photo_path)) {
            return $this->errorResponse('POD delivery photo is not available.', 404, 'FILE_NOT_FOUND');
        }

        return Storage::disk('public')->response($pod->photo_path);
    }

    /**
     * Allow customers viewing /track/{token} to self-subscribe for automated email or SMS alerts.
     */
    public function subscribe(PublicSubscribeTrackingRequest $request, string $token): JsonResponse
    {
        $link = $this->publicTrackingService->resolveAccessibleLink($token);
        $validated = $request->validated();

        $channel = $validated['channel'];
        $recipient = trim((string) $validated['recipient']);
        if ($channel === 'email') {
            $recipient = strtolower($recipient);
        }

        $subscription = ShipmentNotificationSubscription::updateOrCreate(
            [
                'shipment_id' => $link->shipment->id,
                'channel' => $channel,
                'recipient' => $recipient,
            ],
            [
                'recipient_name' => $validated['recipient_name'] ?? null,
                'events' => array_values(array_unique($validated['events'])),
                'enabled' => true,
            ]
        );

        return $this->createdResponse(
            new ShipmentNotificationSubscriptionResource($subscription),
            ['message' => 'Subscribed to automated shipment milestone alerts.']
        );
    }

    private function resolveDownloadFilename(ShipmentDocument $document): string
    {
        $extension = pathinfo((string) $document->file_path, PATHINFO_EXTENSION);
        $baseName = $document->name ?: basename((string) $document->file_path);

        if ($extension && ! str_ends_with(strtolower($baseName), '.'.strtolower($extension))) {
            return "{$baseName}.{$extension}";
        }

        return $baseName;
    }
}
