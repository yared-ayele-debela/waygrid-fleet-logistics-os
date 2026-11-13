<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('depots', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('name');
            $table->string('code', 20)->nullable()->unique();
            $table->string('address');
            $table->string('city', 100)->nullable()->index();
            $table->string('country', 100)->nullable();
            $table->string('region', 10)->default('US')->index();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->unsignedInteger('capacity_trucks')->default(20);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('bay_layouts', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('name');
            $table->unsignedTinyInteger('rows');
            $table->unsignedTinyInteger('cols');
            $table->timestamps();
        });

        Schema::create('bays', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('bay_layout_id')->constrained('bay_layouts')->cascadeOnDelete();
            $table->string('code', 16);
            $table->unsignedTinyInteger('row');
            $table->unsignedTinyInteger('col');
            $table->decimal('max_weight_kg', 10, 2);
            $table->timestamps();

            $table->unique(['bay_layout_id', 'code']);
            $table->index(['bay_layout_id', 'row', 'col']);
        });

        Schema::create('drivers', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('depot_id')->nullable()->constrained('depots')->nullOnDelete();
            $table->string('license_number', 64)->unique();
            $table->string('license_class', 24)->default('CDL-A');
            $table->date('license_expires_at')->index();
            $table->string('phone', 40);
            $table->string('status', 32)->default('available')->index();
            $table->unsignedTinyInteger('performance_score')->default(92);
            $table->decimal('hours_this_week', 5, 2)->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('driver_violations', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->string('type', 64)->index();
            $table->string('severity', 20)->default('medium')->index();
            $table->text('description');
            $table->timestamp('occurred_at')->index();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('vehicles', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('plate', 32)->unique();
            $table->string('make', 80);
            $table->string('model', 100);
            $table->string('type', 48)->index();
            $table->decimal('capacity_kg', 10, 2);
            $table->unsignedSmallInteger('pallet_capacity')->default(33);
            $table->foreignId('bay_layout_id')->nullable()->constrained('bay_layouts')->nullOnDelete();
            $table->string('status', 32)->default('available')->index();
            $table->foreignId('depot_id')->nullable()->constrained('depots')->nullOnDelete();
            $table->unsignedInteger('odometer_km')->default(0);
            $table->foreignId('current_driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->string('vin', 40)->unique();
            $table->unsignedSmallInteger('year');
            $table->string('fuel_type', 24)->default('diesel');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'depot_id']);
        });

        Schema::create('vehicle_documents', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('type', 64)->index();
            $table->string('name')->nullable();
            $table->string('file_path');
            $table->date('expires_at')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_documents');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('driver_violations');
        Schema::dropIfExists('drivers');
        Schema::dropIfExists('bays');
        Schema::dropIfExists('bay_layouts');
        Schema::dropIfExists('depots');
    }
};
