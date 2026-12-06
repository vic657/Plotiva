<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_platform_routes_require_an_administrator(): void
    {
        $this->getJson('/api/admin/overview')->assertUnauthorized();

        $this->actingAs(User::factory()->create());

        $this->getJson('/api/admin/overview')->assertForbidden();
        $this->getJson('/api/admin/organizations')->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->postJson('/api/admin/organizations')->assertForbidden();
        $this->putJson('/api/admin/organizations/1')->assertForbidden();
    }

    public function test_administrator_can_manage_organizations_and_view_users(): void
    {
        $admin = User::factory()->create(['is_platform_admin' => true]);
        $this->actingAs($admin);

        $this->postJson('/api/admin/organizations', ['status' => 'invalid'])
            ->assertUnprocessable()->assertJsonValidationErrors(['status', 'name', 'contact_email']);

        $organization = ['name' => 'Acacia Properties', 'contact_email' => 'office@example.com', 'status' => 'active'];
        $id = $this->postJson('/api/admin/organizations', $organization)->assertCreated()->json('id');
        $this->getJson('/api/admin/overview')->assertJsonPath('active_organizations', 1);
        $this->putJson("/api/admin/organizations/{$id}", array_replace($organization, ['status' => 'archived']))->assertOk();
        $this->getJson('/api/admin/overview')->assertJsonPath('active_organizations', 0);
        $this->getJson('/api/admin/organizations')->assertJsonPath('data.0.status', 'archived');
        $this->getJson('/api/admin/users')->assertJsonPath('data.0.email', $admin->email)
            ->assertJsonMissingPath('data.0.password');
    }
}
