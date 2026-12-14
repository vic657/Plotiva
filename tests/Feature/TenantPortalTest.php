<?php

namespace Tests\Feature;

use App\Models\Plot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class TenantPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_invitation_links_a_single_tenancy_to_the_tenant_account(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $this->get('/api/tenant/tenancies')->assertUnauthorized();
        $this->withHeader('Origin', 'http://localhost:5173');
        $landlord = User::factory()->create(['operator_role' => 'landlord']);
        $agent = User::factory()->create(['operator_role' => 'agent']);
        $plot = Plot::create(['name' => 'Acacia Court', 'location' => 'Nairobi']);
        $landlord->plots()->attach($plot->id, ['role' => 'landlord']);
        $unit = $plot->units()->create(['door_number' => 'A1', 'monthly_rent' => 18000]);
        $stay = $unit->occupancies()->create(['tenant_name' => 'Amani', 'phone' => '0700000000', 'move_in' => '2025-01-01', 'active_unit_id' => $unit->id]);
        $otherStay = $unit->occupancies()->create(['tenant_name' => 'Former Tenant', 'phone' => '0700000001', 'move_in' => '2024-01-01', 'move_out' => '2025-01-01']);
        $stay->householdEntries()->create([
            'request_key' => Str::uuid(), 'kind' => 'charge', 'category' => 'rent', 'amount_cents' => 1800000, 'entry_date' => '2025-02-01',
        ]);
        $base = "/api/workspace/plots/{$plot->id}/units/{$unit->id}/occupancies/{$stay->id}";
        $email = ['email' => 'amani@example.com'];

        $this->actingAs($agent)->postJson("{$base}/invite", $email)->assertNotFound();
        $agent->plots()->attach($plot->id, ['role' => 'agent']);
        $old = $this->actingAs($agent)->postJson("{$base}/invite", $email)->assertOk()->json('token');
        $this->actingAs($landlord)->deleteJson("{$base}/invite")->assertNoContent();
        $token = $this->postJson("{$base}/invite", $email)->assertOk()->json('token');
        $this->assertDatabaseHas('unit_occupancies', ['id' => $stay->id, 'invite_hash' => hash('sha256', $token)]);
        $this->postJson('/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();

        $credentials = $email + ['password' => 'test-tenant-password', 'password_confirmation' => 'test-tenant-password'];
        $this->postJson('/tenant-invitations/accept', $credentials + ['token' => $old])->assertUnprocessable();
        $this->postJson('/tenant-invitations/accept', array_replace($credentials, ['email' => 'other@example.com', 'token' => $token]))->assertUnprocessable();
        $this->postJson('/tenant-invitations/accept', $credentials + ['token' => $token])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertJsonPath('dashboard', 'tenant');
        $this->getJson('/api/tenant/tenancies')->assertJsonCount(1)->assertJsonPath('0.id', $stay->id);
        $this->getJson("/api/tenant/tenancies/{$stay->id}/report")->assertJsonPath('entries.0.amount_cents', 1800000);
        $this->getJson("/api/tenant/tenancies/{$otherStay->id}/report")->assertNotFound();
        $this->postJson("{$base}/report", [])->assertNotFound();
        $this->postJson("/api/tenant/tenancies/{$stay->id}/report", [])->assertMethodNotAllowed();
        $this->postJson('/tenant-invitations/accept', ['token' => $token])->assertUnprocessable();

        $this->actingAs($landlord)->patchJson("{$base}/move-out", ['move_out' => '2025-06-01'])->assertOk();
        $tenant = User::where('email', $email['email'])->firstOrFail();
        $this->actingAs($tenant)->getJson('/api/tenant/tenancies')->assertJsonPath('0.move_out', '2025-06-01');
        $this->getJson("/api/tenant/tenancies/{$stay->id}/report")->assertOk();
    }
}
