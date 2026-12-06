<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['name', 'location'])]
class Plot extends Model
{
    use SoftDeletes;

    public function units(): HasMany
    {
        return $this->hasMany(RentalUnit::class);
    }
}
