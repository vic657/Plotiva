<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('operator_role')->nullable();
        });

        foreach (['agent', 'landlord'] as $role) {
            DB::table('users')->whereIn('id', function ($query) use ($role) {
                $query->select('user_id')->from('plot_user')->where('role', $role);
            })->update(['operator_role' => $role]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('operator_role');
        });
    }
};
