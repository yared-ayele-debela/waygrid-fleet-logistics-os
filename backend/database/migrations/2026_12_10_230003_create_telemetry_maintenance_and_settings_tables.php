<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gps_positions', function (Blueprint $table): void {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->decimal('speed', 6, 2)->default(0);
            $table->decimal('heading', 5, 2)->default(0);
            $table->timestamp('recorded_at');
            $table->timestamps();

            $table->index(['vehicle_id', 'recorded_at']);
        });

        Schema::create('vehicle_latest_positions', function (Blueprint $table): void {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';

            $table->id();
            $table->foreignId('vehicle_id')->unique()->constrained('vehicles')->cascadeOnDelete();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->decimal('speed', 6, 2)->default(0);
            $table->decimal('heading', 5, 2)->default(0);
            $table->timestamp('recorded_at')->index();
            $table->timestamps();
        });

        Schema::create('geofences', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('name');
            $table->string('type', 32)->default('depot')->index();
            $table->decimal('center_lat', 10, 7);
            $table->decimal('center_lng', 10, 7);
            $table->unsignedInteger('radius_m');
            $table->string('color', 16)->default('#7C3AED');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('alerts', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('type', 48)->index();
            $table->string('severity', 20)->default('warning')->index();
            $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->foreignId('shipment_id')->nullable()->constrained('shipments')->nullOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->text('message');
            $table->timestamp('resolved_at')->nullable()->index();
            $table->timestamps();

            $table->index(['severity', 'resolved_at']);
        });

        Schema::create('maintenance_schedules', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('type', 80);
            $table->unsignedInteger('interval_km')->default(30000);
            $table->unsignedSmallInteger('interval_days')->default(180);
            $table->timestamp('last_done_at')->nullable();
            $table->unsignedInteger('last_done_odometer_km')->default(0);
            $table->timestamp('next_due_at')->nullable()->index();
            $table->unsignedInteger('next_due_km')->default(30000)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('work_orders', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('code', 32)->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('title');
            $table->string('category', 48)->default('Preventive')->index();
            $table->string('priority', 20)->default('medium')->index();
            $table->string('status', 24)->default('open')->index();
            $table->decimal('cost', 10, 2)->default(0);
            $table->string('vendor')->nullable();
            $table->string('mechanic')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('opened_at')->index();
            $table->timestamp('scheduled_at')->nullable()->index();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['vehicle_id', 'status']);
        });

        Schema::create('fuel_logs', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->decimal('liters', 8, 2);
            $table->decimal('cost', 10, 2);
            $table->unsignedInteger('odometer_km');
            $table->unsignedInteger('distance_km')->default(0);
            $table->string('station');
            $table->timestamp('filled_at')->index();
            $table->boolean('is_anomaly')->default(false)->index();
            $table->string('anomaly_reason')->nullable();
            $table->timestamps();

            $table->index(['vehicle_id', 'filled_at']);
        });

        Schema::create('notification_rules', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('event', 80)->index();
            $table->string('channel', 32)->default('in_app');
            $table->boolean('enabled')->default(true);
            $table->timestamps();

            $table->unique(['user_id', 'event', 'channel']);
        });

        Schema::create('company_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('company_name')->default('Haulora Logistics Group');
            $table->string('legal_entity')->default('Haulora International Freight B.V.');
            $table->string('tax_id')->default('NL862910442B01');
            $table->string('hq_address')->default('Maasvlakte Plaza 12, Rotterdam, NL');
            $table->string('timezone', 64)->default('UTC');
            $table->string('currency', 8)->default('USD');
            $table->string('distance_unit', 8)->default('km');
            $table->string('weight_unit', 8)->default('kg');
            $table->json('integrations')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('company_settings');
        Schema::dropIfExists('notification_rules');
        Schema::dropIfExists('fuel_logs');
        Schema::dropIfExists('work_orders');
        Schema::dropIfExists('maintenance_schedules');
        Schema::dropIfExists('alerts');
        Schema::dropIfExists('geofences');
        Schema::dropIfExists('vehicle_latest_positions');
        Schema::dropIfExists('gps_positions');
    }
};
