<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

#[Fillable(['door_number', 'block', 'label', 'floor', 'rent_amount', 'rent_period', 'monthly_rent', 'unit_type'])]
class RentalUnit extends Model
{
    public const RENT_PERIODS = ['daily', 'weekly', 'monthly'];

    protected $attributes = ['rent_period' => 'monthly'];

    protected $appends = ['monthly_rent'];

    public function plot(): BelongsTo
    {
        return $this->belongsTo(Plot::class);
    }

    public function occupancies(): HasMany
    {
        return $this->hasMany(UnitOccupancy::class);
    }

    public function activeOccupancy(): HasOne
    {
        return $this->hasOne(UnitOccupancy::class, 'active_unit_id');
    }

    protected function casts(): array
    {
        return ['floor' => 'integer', 'rent_amount' => 'integer'];
    }

    public static function acceptsFlexibleRent(?string $type): bool
    {
        $normalized = Str::lower($type ?? '');
        $normalized = preg_replace('/[\s&-]+/', '', $normalized);

        return in_array($normalized, ['bn', 'bnb', 'bb', 'airbnb', 'bedandbreakfast', 'studio', 'studioapartment'], true);
    }

    protected function monthlyRent(): Attribute
    {
        return Attribute::make(
            get: fn ($value, array $attributes): ?int => $attributes['rent_period'] === 'monthly' && isset($attributes['rent_amount'])
                ? (int) $attributes['rent_amount']
                : null,
            set: fn ($value): array => ['rent_amount' => $value],
        );
    }
}
