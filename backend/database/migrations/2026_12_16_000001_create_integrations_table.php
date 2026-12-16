<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('integrations', function (Blueprint $table): void {
            $table->id();
            $table->string('public_id', 26)->unique();
            $table->string('provider', 50)->unique();
            $table->string('name', 120);
            $table->string('category', 60);
            $table->text('description');
            $table->boolean('enabled')->default(false);
            $table->string('endpoint_url', 500)->nullable();
            $table->text('credentials')->nullable(); // Encrypted at rest via Laravel's encrypted:array cast
            $table->json('settings')->nullable();
            $table->timestamp('last_synced_at')->nullable();
            $table->string('last_sync_status', 32)->nullable();
            $table->text('last_sync_message')->nullable();
            $table->unsignedInteger('last_sync_records')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('integrations');
    }
};
