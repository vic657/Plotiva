<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['active_unit_id', 'tenant_name', 'phone', 'email', 'move_in', 'move_out', 'rent_period'])]
#[Hidden(['invite_hash'])]
class UnitOccupancy extends Model
{
    protected function casts(): array
    {
        return ['invite_expires_at' => 'datetime'];
    }

    public function rentalUnit(): BelongsTo
    {
        return $this->belongsTo(RentalUnit::class);
    }

    public function billingCategories(): array
    {
        return $this->rent_period === 'monthly' ? ['rent', 'water', 'garbage'] : ['rent'];
    }

    public function householdReport(): array
    {
        return [
            'entries' => $this->householdEntries()->latest('entry_date')->latest('id')->get(),
            'categories' => $this->billingCategories(),
        ];
    }

    public function householdEntries(): HasMany
    {
        return $this->hasMany(HouseholdEntry::class);
    }
}
