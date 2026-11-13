<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('locations', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('name');
            $table->string('address');
            $table->string('city', 100)->nullable()->index();
            $table->string('country', 100)->nullable();
            $table->string('region', 10)->default('US')->index();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->string('type', 32)->default('customer')->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('shipments', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('reference', 40)->unique();
            $table->foreignId('origin_id')->constrained('locations')->restrictOnDelete();
            $table->foreignId('destination_id')->constrained('locations')->restrictOnDelete();
            $table->string('customer_name')->nullable();
            $table->string('status', 32)->default('queued')->index();
            $table->unsignedTinyInteger('progress_percent')->default(0);
            $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->timestamp('scheduled_start')->nullable()->index();
            $table->timestamp('scheduled_end')->nullable()->index();
            $table->timestamp('actual_start')->nullable();
            $table->timestamp('actual_end')->nullable();
            $table->foreignId('dispatcher_id')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('distance_km', 10, 2)->default(0);
            $table->decimal('revenue', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'scheduled_start']);
            $table->index(['vehicle_id', 'scheduled_start', 'scheduled_end']);
            $table->index(['driver_id', 'scheduled_start', 'scheduled_end']);
        });

        Schema::create('freight_units', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('reference', 40)->unique();
            $table->foreignId('shipment_id')->nullable()->constrained('shipments')->nullOnDelete();
            $table->string('description');
            $table->decimal('weight_kg', 10, 2);
            $table->unsignedSmallInteger('pallets')->default(1);
            $table->string('route_code', 32)->index();
            $table->string('status', 32)->default('unassigned')->index();
            $table->boolean('fragile')->default(false);
            $table->boolean('temperature_controlled')->default(false);
            $table->string('priority', 20)->default('standard');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['shipment_id', 'status']);
        });

        Schema::create('load_plans', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('code', 40)->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->foreignId('shipment_id')->nullable()->constrained('shipments')->nullOnDelete();
            $table->string('status', 24)->default('planning')->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('loaded_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['vehicle_id', 'status']);
        });

        Schema::create('load_plan_assignments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('load_plan_id')->constrained('load_plans')->cascadeOnDelete();
            $table->foreignId('freight_unit_id')->constrained('freight_units')->cascadeOnDelete();
            $table->foreignId('bay_id')->constrained('bays')->cascadeOnDelete();
            $table->unsignedSmallInteger('sequence')->default(1);
            $table->timestamps();

            $table->unique(['load_plan_id', 'bay_id']);
            $table->unique(['load_plan_id', 'freight_unit_id']);
        });

        Schema::create('dispatch_assignments', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->unique()->constrained('shipments')->cascadeOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->string('status', 24)->default('unassigned')->index();
            $table->timestamp('sent_to_driver_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('proof_of_delivery', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('shipment_id')->unique()->constrained('shipments')->cascadeOnDelete();
            $table->string('signed_by');
            $table->string('signature_path')->nullable();
            $table->string('photo_path')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('delivered_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('proof_of_delivery');
        Schema::dropIfExists('dispatch_assignments');
        Schema::dropIfExists('load_plan_assignments');
        Schema::dropIfExists('load_plans');
        Schema::dropIfExists('freight_units');
        Schema::dropIfExists('shipments');
        Schema::dropIfExists('locations');
    }
};
