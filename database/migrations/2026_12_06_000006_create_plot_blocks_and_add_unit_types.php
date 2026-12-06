<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plot_blocks', function (Blueprint $table) {
            $table->foreignId('plot_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->primary(['plot_id', 'name']);
        });

        DB::table('plot_blocks')->insertUsing(
            ['plot_id', 'name'],
            DB::table('rental_units')->select('plot_id', 'block')->where('block', '<>', '')->distinct(),
        );

        Schema::table('rental_units', function (Blueprint $table) {
            $table->string('unit_type', 60)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('rental_units', function (Blueprint $table) {
            $table->dropColumn('unit_type');
        });
        Schema::dropIfExists('plot_blocks');
    }
};
