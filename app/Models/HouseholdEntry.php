<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['request_key', 'category', 'kind', 'amount_cents', 'entry_date', 'note'])]
class HouseholdEntry extends Model
{
    protected function casts(): array
    {
        return ['amount_cents' => 'integer'];
    }
}
