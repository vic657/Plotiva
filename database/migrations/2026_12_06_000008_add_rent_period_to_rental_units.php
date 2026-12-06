<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rental_units', function (Blueprint $table) {
            $table->renameColumn('monthly_rent', 'rent_amount');
            $table->string('rent_period', 12)->default('monthly');
        });
    }

    public function down(): void
    {
        if (DB::table('rental_units')->where('rent_period', '<>', 'monthly')->exists()) {
            throw new LogicException('Daily or weekly rates cannot be rolled back to monthly rates without changing their meaning.');
        }

        Schema::table('rental_units', function (Blueprint $table) {
            $table->dropColumn('rent_period');
            $table->renameColumn('rent_amount', 'monthly_rent');
        });
    }
};
