<?php

namespace Tests\Feature;

use App\Models\Plot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlotWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_the_owner_can_delete_a_plot_and_its_records_are_retained(): void
    {
        $owner = User::factory()->create(['operator_role' => 'landlord']);
        $agent = User::factory()->create(['operator_role' => 'agent']);
        $otherLandlord = User::factory()->create(['operator_role' => 'landlord']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $other = Plot::create(['name' => 'Other plot', 'location' => 'Nairobi']);
        $owner->plots()->attach([$plot->id, $other->id], ['role' => 'landlord']);
        $agent->plots()->attach($plot->id, ['role' => 'agent']);
        $unit = $plot->units()->create(['door_number' => 'A1', 'monthly_rent' => 18000]);
        $endpoint = "/api/workspace/plots/{$plot->id}";

        $this->deleteJson($endpoint)->assertUnauthorized();
        $this->actingAs($agent)->deleteJson($endpoint)->assertForbidden();
        $this->actingAs($otherLandlord)->deleteJson($endpoint)->assertNotFound();
        $this->actingAs($owner)->deleteJson($endpoint)->assertNoContent();
        $this->getJson('/api/workspace')->assertJsonCount(1, 'plots')->assertJsonPath('plots.0.id', $other->id);
        $this->getJson("{$endpoint}/units")->assertNotFound();
        $this->actingAs($agent)->getJson('/api/workspace')->assertJsonCount(0, 'plots');
        $this->getJson("{$endpoint}/blocks")->assertNotFound();
        $this->assertSoftDeleted('plots', ['id' => $plot->id]);
        $this->assertDatabaseHas('rental_units', ['id' => $unit->id, 'plot_id' => $plot->id]);
    }

    public function test_landlord_can_manage_multiple_plots_independently(): void
    {
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $agent = User::factory()->create(['operator_role' => 'agent']);
        $this->actingAs($landlord);

        $first = $this->postJson('/api/workspace/plots', ['name' => 'Acacia Court', 'location' => 'Nairobi'])
            ->assertCreated()->json('id');
        $second = $this->postJson('/api/workspace/plots', ['name' => 'Bahari Apartments', 'location' => 'Mombasa'])
            ->assertCreated()->json('id');
        $this->getJson('/api/workspace')->assertOk()->assertJsonCount(2, 'plots')
            ->assertJsonPath('plots.0.id', $first)->assertJsonPath('plots.1.id', $second);

        $firstUnits = "/api/workspace/plots/{$first}/units";
        $secondUnits = "/api/workspace/plots/{$second}/units";
        $unit = $this->postJson($firstUnits, ['door_number' => 'A1', 'monthly_rent' => 18000])
            ->assertCreated()->json('id');
        $this->postJson($secondUnits, ['door_number' => 'A1', 'monthly_rent' => 24000])->assertCreated();
        $this->putJson("{$secondUnits}/{$unit}", ['door_number' => 'A2', 'monthly_rent' => 500])->assertNotFound();
        $this->getJson($firstUnits)->assertJsonCount(1)->assertJsonPath('0.monthly_rent', 18000);
        $this->getJson($secondUnits)->assertJsonCount(1)->assertJsonPath('0.monthly_rent', 24000);

        $this->postJson("/api/workspace/plots/{$first}/agents", ['email' => $agent->email])->assertOk();
        $this->actingAs($agent)->getJson('/api/workspace')->assertJsonCount(1, 'plots')->assertJsonPath('plots.0.id', $first);
        $this->getJson($secondUnits)->assertNotFound();
    }

    public function test_admin_can_create_operators_who_can_manage_only_assigned_plots(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $this->withHeader('Origin', 'http://localhost:5173');
        $admin = User::factory()->create(['is_platform_admin' => true]);
        $otherPlot = Plot::create(['name' => 'Other plot', 'location' => 'Nakuru']);
        $password = 'example-password-2026';
        $account = [
            'name' => 'Amani',
            'email' => 'amani@example.com',
            'password' => $password,
            'password_confirmation' => $password,
            'role' => 'landlord',
        ];

        $this->actingAs($admin)->postJson('/api/admin/operators', array_replace($account, [
            'password_confirmation' => 'different-password',
            'plot_id' => $otherPlot->id,
        ]))->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->assertDatabaseMissing('users', ['email' => $account['email']]);

        $this->actingAs($admin)->postJson('/api/admin/operators', $account)
            ->assertCreated()->assertJsonPath('role', 'landlord')->assertJsonMissingPath('password');

        $this->postJson('/api/admin/operators', array_replace($account, [
            'email' => 'agent@example.com', 'role' => 'agent',
        ]))->assertCreated()->assertJsonPath('role', 'agent');
        $this->assertDatabaseCount('plots', 1);
        $this->postJson('/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->postJson('/login', ['email' => $account['email'], 'password' => $password])->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/workspace')->assertOk()->assertJsonPath('role', 'landlord')->assertJsonCount(0, 'plots');
        $plotId = $this->postJson('/api/workspace/plots', ['name' => 'Acacia Court', 'location' => 'Nairobi'])
            ->assertCreated()->json('id');
        $this->getJson('/api/workspace')->assertOk()->assertJsonCount(1, 'plots')
            ->assertJsonPath('plots.0.pivot.role', 'landlord');
        $this->postJson('/api/admin/operators', $account)->assertForbidden();
        $this->getJson("/api/workspace/plots/{$otherPlot->id}/units")->assertNotFound();
        $this->postJson("/api/workspace/plots/{$otherPlot->id}/units", [])->assertNotFound();

        $units = "/api/workspace/plots/{$plotId}/units";
        $id = $this->postJson($units, ['door_number' => 'A1', 'monthly_rent' => 18000])->assertCreated()->json('id');
        $this->putJson("{$units}/{$id}", ['door_number' => 'A1', 'monthly_rent' => 19000])->assertOk();
        $this->getJson($units)->assertJsonPath('0.monthly_rent', 19000);

        $agents = "/api/workspace/plots/{$plotId}/agents";
        $landlord = User::where('email', $account['email'])->firstOrFail();
        $agent = User::where('email', 'agent@example.com')->firstOrFail();

        $this->actingAs($agent);
        $this->getJson('/api/workspace')->assertOk()->assertJsonCount(0, 'plots');
        $this->postJson('/api/workspace/plots', ['name' => 'Blocked', 'location' => 'Nairobi'])->assertForbidden();
        $this->getJson($units)->assertNotFound();
        $this->actingAs($landlord)->postJson($agents, ['email' => $agent->email])->assertOk();
        $this->getJson($agents)->assertJsonPath('0.email', $agent->email);

        $otherLandlord = User::factory()->create(['operator_role' => 'landlord']);
        $this->actingAs($otherLandlord)->postJson($agents, ['email' => $agent->email])->assertNotFound();

        $this->actingAs($agent);
        $this->getJson('/api/workspace')->assertJsonPath('plots.0.pivot.role', 'agent');
        $this->getJson($units)->assertJsonPath('0.door_number', 'A1');
        $this->getJson($agents)->assertForbidden();
        $this->actingAs($landlord)->deleteJson("{$agents}/{$agent->id}")->assertNoContent();
        $this->actingAs($agent)->getJson($units)->assertNotFound();
    }
}
