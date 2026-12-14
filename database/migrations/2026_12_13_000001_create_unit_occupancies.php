<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('unit_occupancies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rental_unit_id')->constrained()->cascadeOnDelete();
            $table->foreignId('active_unit_id')->nullable()->unique()->constrained('rental_units')->cascadeOnDelete();
            $table->string('tenant_name');
            $table->string('phone', 40);
            $table->string('email')->nullable();
            $table->date('move_in');
            $table->date('move_out')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('unit_occupancies');
    }
};
