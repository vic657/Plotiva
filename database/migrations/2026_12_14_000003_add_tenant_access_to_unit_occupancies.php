<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('unit_occupancies', function (Blueprint $table) {
            $table->foreignId('tenant_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('invite_hash', 64)->nullable()->unique();
            $table->timestamp('invite_expires_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('unit_occupancies', function (Blueprint $table) {
            $table->dropConstrainedForeignId('tenant_user_id');
            $table->dropUnique(['invite_hash']);
            $table->dropColumn(['invite_hash', 'invite_expires_at']);
        });
    }
};
