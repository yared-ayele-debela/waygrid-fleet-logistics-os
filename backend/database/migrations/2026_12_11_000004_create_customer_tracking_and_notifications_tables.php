<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipment_tracking_links', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->string('token', 64)->unique();
            $table->boolean('is_active')->default(true);
            $table->boolean('allow_documents')->default(true);
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->unsignedInteger('view_count')->default(0);
            $table->timestamp('last_viewed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['shipment_id', 'is_active']);
        });

        Schema::create('shipment_stops', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->unsignedSmallInteger('sequence')->default(1);
            $table->string('type', 24)->default('waypoint');
            $table->foreignId('location_id')->nullable()->constrained('locations')->nullOnDelete();
            $table->string('name', 160);
            $table->string('address', 255)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->decimal('lat', 10, 7)->nullable();
            $table->decimal('lng', 10, 7)->nullable();
            $table->string('status', 24)->default('pending');
            $table->timestamp('planned_arrival_at')->nullable();
            $table->timestamp('planned_departure_at')->nullable();
            $table->timestamp('actual_arrival_at')->nullable();
            $table->timestamp('actual_departure_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['shipment_id', 'sequence']);
        });

        Schema::create('shipment_notification_subscriptions', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->string('channel', 24);
            $table->string('recipient', 255);
            $table->string('recipient_name', 160)->nullable();
            $table->text('webhook_secret')->nullable();
            $table->json('events');
            $table->boolean('enabled')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['shipment_id', 'enabled']);
            $table->unique(['shipment_id', 'channel', 'recipient'], 'shipment_notif_sub_unique');
        });

        Schema::create('shipment_notification_logs', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->foreignId('subscription_id')
                ->nullable()
                ->constrained('shipment_notification_subscriptions')
                ->nullOnDelete();
            $table->string('event', 32);
            $table->string('channel', 24);
            $table->string('recipient', 255);
            $table->string('status', 24)->default('queued');
            $table->json('payload')->nullable();
            $table->unsignedSmallInteger('response_code')->nullable();
            $table->text('response_body')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->index(['shipment_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipment_notification_logs');
        Schema::dropIfExists('shipment_notification_subscriptions');
        Schema::dropIfExists('shipment_stops');
        Schema::dropIfExists('shipment_tracking_links');
    }
};
