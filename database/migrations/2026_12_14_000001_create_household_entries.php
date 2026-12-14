<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('household_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('unit_occupancy_id')->constrained()->cascadeOnDelete();
            $table->uuid('request_key');
            $table->string('category', 16);
            $table->string('kind', 16);
            $table->unsignedBigInteger('amount_cents');
            $table->date('entry_date');
            $table->string('note')->nullable();
            $table->timestamps();
            $table->unique(['unit_occupancy_id', 'request_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('household_entries');
    }
};
