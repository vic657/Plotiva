<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('unit_occupancies', function (Blueprint $table) {
            $table->string('rent_period', 12)->default('monthly');
        });

        DB::table('unit_occupancies')
            ->join('rental_units', 'rental_units.id', '=', 'unit_occupancies.rental_unit_id')
            ->whereIn('rental_units.rent_period', ['daily', 'weekly'])
            ->select('unit_occupancies.id', 'rental_units.rent_period')
            ->chunkById(250, function ($stays) {
                foreach ($stays->groupBy('rent_period') as $period => $group) {
                    DB::table('unit_occupancies')->whereIn('id', $group->pluck('id'))->update(['rent_period' => $period]);
                }
            }, 'unit_occupancies.id', 'id');
    }

    public function down(): void
    {
        Schema::table('unit_occupancies', function (Blueprint $table) {
            $table->dropColumn('rent_period');
        });
    }
};
