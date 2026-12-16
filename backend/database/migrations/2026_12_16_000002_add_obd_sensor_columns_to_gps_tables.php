<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gps_positions', function (Blueprint $table): void {
            $table->decimal('fuel_level_pct', 5, 2)->nullable()->after('heading');
            $table->decimal('engine_temp_c', 5, 2)->nullable()->after('fuel_level_pct');
            $table->decimal('battery_volts', 6, 2)->nullable()->after('engine_temp_c');
            $table->decimal('tire_pressure_psi', 5, 2)->nullable()->after('battery_volts');
        });

        Schema::table('vehicle_latest_positions', function (Blueprint $table): void {
            $table->decimal('fuel_level_pct', 5, 2)->nullable()->after('heading');
            $table->decimal('engine_temp_c', 5, 2)->nullable()->after('fuel_level_pct');
            $table->decimal('battery_volts', 6, 2)->nullable()->after('engine_temp_c');
            $table->decimal('tire_pressure_psi', 5, 2)->nullable()->after('battery_volts');
        });
    }

    public function down(): void
    {
        Schema::table('gps_positions', function (Blueprint $table): void {
            $table->dropColumn([
                'fuel_level_pct',
                'engine_temp_c',
                'battery_volts',
                'tire_pressure_psi',
            ]);
        });

        Schema::table('vehicle_latest_positions', function (Blueprint $table): void {
            $table->dropColumn([
                'fuel_level_pct',
                'engine_temp_c',
                'battery_volts',
                'tire_pressure_psi',
            ]);
        });
    }
};
