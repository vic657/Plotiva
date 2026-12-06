<?php

namespace Tests\Feature;

use App\Models\Plot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BulkRentalUnitTest extends TestCase
{
    use RefreshDatabase;

    public function test_short_stay_units_can_use_flexible_rent_periods_in_single_and_bulk_entry(): void
    {
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $landlord->plots()->attach($plot->id, ['role' => 'landlord']);
        $this->actingAs($landlord);
        $endpoint = "/api/workspace/plots/{$plot->id}/units";

        $daily = ['door_number' => 'A1', 'unit_type' => 'BnB', 'floor' => 1, 'rent_amount' => 2500, 'rent_period' => 'daily'];
        $dailyId = $this->postJson($endpoint, $daily)->assertCreated()
            ->assertJsonPath('rent_period', 'daily')->assertJsonPath('monthly_rent', null)->json('id');
        $this->putJson("{$endpoint}/{$dailyId}", array_replace($daily, ['rent_amount' => 10000, 'rent_period' => 'weekly']))
            ->assertOk()->assertJsonPath('rent_period', 'weekly')->assertJsonPath('rent_amount', 10000);
        $this->putJson("{$endpoint}/{$dailyId}", [
            'door_number' => 'A1', 'unit_type' => 'One bedroom', 'rent_amount' => 10000, 'rent_period' => 'daily',
        ])->assertUnprocessable()->assertJsonValidationErrors('rent_period');

        $studio = array_replace($daily, ['door_number' => 'S1', 'unit_type' => 'Studio', 'rent_period' => 'weekly']);
        $bedroom = array_replace($daily, ['door_number' => 'B1', 'unit_type' => 'One bedroom']);
        $this->postJson("{$endpoint}/bulk", ['units' => [$studio, $bedroom]])
            ->assertUnprocessable()->assertJsonValidationErrors('units.1.rent_period');
        $this->assertDatabaseMissing('rental_units', ['door_number' => 'S1']);
        $this->postJson("{$endpoint}/bulk", ['units' => [$studio]])->assertCreated();
        $this->assertDatabaseHas('rental_units', ['door_number' => 'S1', 'rent_period' => 'weekly', 'rent_amount' => 2500]);

        $this->postJson($endpoint, ['door_number' => 'M1', 'unit_type' => 'Bedsitter', 'monthly_rent' => 18000])
            ->assertCreated()->assertJsonPath('rent_period', 'monthly')
            ->assertJsonPath('monthly_rent', 18000)->assertJsonPath('rent_amount', 18000);
    }

    public function test_bulk_creation_handles_ten_floors_and_rolls_back_on_a_door_conflict(): void
    {
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $landlord->plots()->attach($plot->id, ['role' => 'landlord']);
        $plot->units()->create(['door_number' => 'Caretaker', 'monthly_rent' => 0]);
        $endpoint = "/api/workspace/plots/{$plot->id}/units";

        $batch = [];
        foreach (range(1, 10) as $floor) {
            foreach (range(1, 30) as $door) {
                $batch[] = [
                    'door_number' => sprintf('%d-%02d', $floor, $door),
                    'floor' => $floor,
                    'monthly_rent' => 24000,
                ];
            }
        }

        $this->actingAs($landlord)->postJson("{$endpoint}/bulk", ['units' => $batch])
            ->assertCreated()->assertJsonPath('created', 300);
        $this->assertDatabaseHas('rental_units', ['plot_id' => $plot->id, 'door_number' => '10-30', 'floor' => 10]);
        $this->assertDatabaseHas('rental_units', ['plot_id' => $plot->id, 'door_number' => 'Caretaker', 'floor' => null]);

        $conflicting = array_map(fn ($unit) => array_replace($unit, ['door_number' => 'B-'.$unit['door_number']]), $batch);
        $conflicting[299]['door_number'] = '10-30';
        $this->postJson("{$endpoint}/bulk", ['units' => $conflicting])
            ->assertUnprocessable()->assertJsonValidationErrors('units');
        $this->assertDatabaseCount('rental_units', 301);
        $this->assertDatabaseMissing('rental_units', ['door_number' => 'B-1-01']);

        $this->actingAs(User::factory()->create(['operator_role' => 'agent']))
            ->postJson("{$endpoint}/bulk", ['units' => $batch])->assertNotFound();
    }

    public function test_blocks_can_reuse_door_numbers_and_store_optional_unit_names(): void
    {
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $landlord->plots()->attach($plot->id, ['role' => 'landlord']);
        $endpoint = "/api/workspace/plots/{$plot->id}/units";
        $blocks = "/api/workspace/plots/{$plot->id}/blocks";
        $unit = ['door_number' => 'A1', 'floor' => 1, 'monthly_rent' => 24000, 'label' => 'Corner studio', 'unit_type' => 'Bedsitter'];

        $this->actingAs($landlord)->postJson($blocks, ['name' => 'Block C'])->assertCreated()
            ->assertJsonPath('name', 'BLOCK C');
        $this->getJson($blocks)->assertExactJson(['BLOCK C']);

        $this->postJson($endpoint, $unit + ['block' => 'Block A'])
            ->assertCreated()->assertJsonPath('label', 'Corner studio');
        $this->postJson($endpoint, $unit + ['block' => 'block a'])
            ->assertUnprocessable()->assertJsonValidationErrors('door_number');
        $this->postJson("{$endpoint}/bulk", ['block' => 'Block B', 'units' => [
            $unit,
            ['door_number' => 'B1', 'floor' => 1, 'monthly_rent' => 18000],
        ]])->assertCreated()->assertJsonPath('block', 'BLOCK B')->assertJsonPath('created', 2);
        $this->getJson($blocks)->assertExactJson(['BLOCK A', 'BLOCK B', 'BLOCK C']);
        $this->assertDatabaseHas('rental_units', ['plot_id' => $plot->id, 'block' => 'BLOCK B', 'door_number' => 'A1', 'unit_type' => 'Bedsitter']);

        $blockB = $plot->units()->where('block', 'BLOCK B')->where('door_number', 'A1')->firstOrFail();
        $this->putJson("{$endpoint}/{$blockB->id}", array_replace($unit, ['door_number' => 'B2', 'label' => null, 'unit_type' => 'Two bedrooms']))
            ->assertOk()->assertJsonPath('block', 'BLOCK B')->assertJsonPath('label', null)
            ->assertJsonPath('unit_type', 'Two bedrooms');
        $this->assertDatabaseHas('rental_units', ['plot_id' => $plot->id, 'block' => 'BLOCK A', 'door_number' => 'A1']);
        $this->actingAs(User::factory()->create(['operator_role' => 'agent']))->getJson($blocks)->assertNotFound();
    }
}
