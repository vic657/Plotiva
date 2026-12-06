<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plots', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('location');
            $table->timestamps();
        });

        Schema::create('plot_user', function (Blueprint $table) {
            $table->foreignId('plot_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role');
            $table->primary(['plot_id', 'user_id']);
        });

        Schema::create('rental_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plot_id')->constrained()->cascadeOnDelete();
            $table->string('door_number', 60);
            $table->unsignedInteger('monthly_rent');
            $table->timestamps();
            $table->unique(['plot_id', 'door_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_units');
        Schema::dropIfExists('plot_user');
        Schema::dropIfExists('plots');
    }
};
