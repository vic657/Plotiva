<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rental_units', function (Blueprint $table) {
            $table->string('block', 80)->default('');
            $table->string('label', 100)->nullable();
        });

        Schema::table('rental_units', function (Blueprint $table) {
            $table->unique(['plot_id', 'block', 'door_number'], 'rental_units_plot_block_door_unique');
            $table->dropUnique(['plot_id', 'door_number']);
        });
    }

    public function down(): void
    {
        Schema::table('rental_units', function (Blueprint $table) {
            $table->unique(['plot_id', 'door_number']);
        });

        Schema::table('rental_units', function (Blueprint $table) {
            $table->dropUnique('rental_units_plot_block_door_unique');
            $table->dropColumn(['block', 'label']);
        });
    }
};
