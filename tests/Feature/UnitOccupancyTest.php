<?php

namespace Tests\Feature;

use App\Models\Plot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UnitOccupancyTest extends TestCase
{
    use RefreshDatabase;

    public function test_household_entries_are_scoped_to_the_tenancy_and_retry_safely(): void
    {
        $owner = User::factory()->create(['operator_role' => 'landlord']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $owner->plots()->attach($plot->id, ['role' => 'landlord']);
        $unit = $plot->units()->create(['door_number' => 'A1', 'monthly_rent' => 18000]);
        $other = $plot->units()->create(['door_number' => 'A2', 'monthly_rent' => 18000]);
        $stay = $unit->occupancies()->create(['tenant_name' => 'Amani', 'phone' => '0700000000', 'move_in' => '2025-01-01']);
        $base = "/api/workspace/plots/{$plot->id}/units";
        $report = "{$base}/{$unit->id}/occupancies/{$stay->id}/report";
        $entry = [
            'request_key' => (string) \Illuminate\Support\Str::uuid(),
            'category' => 'water',
            'kind' => 'charge',
            'amount' => '230.45',
            'entry_date' => '2025-02-01',
        ];

        $this->actingAs($owner)->postJson($report, $entry)->assertCreated()->assertJsonPath('amount_cents', 23045);
        $this->postJson($report, $entry)->assertOk();
        $this->getJson($report)->assertOk()->assertJsonCount(1, 'entries');
        $this->getJson("{$base}/{$other->id}/occupancies/{$stay->id}/report")->assertNotFound();
        $shortStay = $other->occupancies()->create([
            'tenant_name' => 'Neema', 'phone' => '0700000001', 'move_in' => '2025-01-01', 'rent_period' => 'daily',
        ]);
        $shortReport = "{$base}/{$other->id}/occupancies/{$shortStay->id}/report";
        $this->getJson($shortReport)->assertJsonPath('categories', ['rent']);
        foreach (['water', 'garbage'] as $category) {
            $this->postJson($shortReport, array_replace($entry, ['category' => $category]))
                ->assertUnprocessable()->assertJsonValidationErrors('category');
        }
        $this->postJson($shortReport, array_replace($entry, ['category' => 'rent']))->assertCreated();
        $this->actingAs(User::factory()->create(['operator_role' => 'agent']))->getJson($report)->assertNotFound();
    }

    public function test_tenant_move_in_and_out_preserves_history_and_respects_plot_access(): void
    {
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $agent = User::factory()->create(['operator_role' => 'agent']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $landlord->plots()->attach($plot->id, ['role' => 'landlord']);
        $unit = $plot->units()->create(['door_number' => 'A1', 'monthly_rent' => 18000]);
        $units = "/api/workspace/plots/{$plot->id}/units";
        $history = "{$units}/{$unit->id}/occupancies";
        $data = ['tenant_name' => 'Amani', 'phone' => '+254700000001', 'move_in' => '2025-06-01'];

        $this->actingAs($agent)->getJson($history)->assertNotFound();
        $this->postJson($history, $data)->assertNotFound();
        $this->actingAs($landlord)->getJson($units)->assertJsonPath('0.occupied', false);
        $id = $this->postJson($history, $data)->assertCreated()->json('id');
        $this->getJson($units)->assertJsonPath('0.occupied', true)->assertJsonMissingPath('0.tenant_name');
        $this->postJson($history, $data)->assertUnprocessable()->assertJsonValidationErrors('unit');
        $agent->plots()->attach($plot->id, ['role' => 'agent']);
        $this->actingAs($agent)->patchJson("{$history}/{$id}/move-out", ['move_out' => '2025-05-01'])->assertUnprocessable();
        $this->patchJson("{$history}/{$id}/move-out", ['move_out' => '2025-07-01'])->assertOk();
        $this->getJson($units)->assertJsonPath('0.occupied', false);
        $this->postJson($history, $data)->assertUnprocessable()->assertJsonValidationErrors('move_in');
        $this->postJson($history, array_replace($data, ['tenant_name' => 'Neema', 'move_in' => '2025-07-01']))->assertCreated();
        $this->getJson($history)->assertJsonCount(2)->assertJsonPath('0.tenant_name', 'Neema')
            ->assertJsonPath('1.move_out', '2025-07-01');
    }
}
