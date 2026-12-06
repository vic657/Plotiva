<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SpaAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_authenticated_account_receives_its_dashboard_destination(): void
    {
        $admin = User::factory()->create(['is_platform_admin' => true]);
        $this->actingAs($admin)->getJson('/api/user')->assertOk()->assertJsonPath('dashboard', 'admin')
            ->assertJsonMissingPath('password');
        foreach (['landlord', 'agent'] as $role) {
            $operator = User::factory()->create(['operator_role' => $role]);
            $this->actingAs($operator)->getJson('/api/user')->assertOk()->assertJsonPath('dashboard', 'workspace');
        }
        $this->actingAs(User::factory()->create())->getJson('/api/user')->assertOk()->assertJsonPath('dashboard', null);
    }

    public function test_the_spa_can_sign_in_and_sign_out(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $user = User::factory()->create();

        $this->withHeader('Origin', 'http://localhost:5173');

        $this->getJson('/api/user')->assertUnauthorized();
        $this->get('/sanctum/csrf-cookie')->assertNoContent();
        $this->postJson('/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertOk()->assertJsonPath('id', $user->id);
        $this->postJson('/logout')->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_signing_out_clears_the_admin_session_before_a_landlord_signs_in(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $this->withHeader('Origin', 'http://localhost:5173');
        $admin = User::factory()->create(['is_platform_admin' => true]);
        $landlord = User::factory()->create(['operator_role' => 'landlord']);

        $this->postJson('/login', ['email' => $admin->email, 'password' => 'password'])->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertJsonPath('dashboard', 'admin');
        $this->postJson('/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertUnauthorized();
        $this->postJson('/logout')->assertNoContent();

        $this->postJson('/login', ['email' => $landlord->email, 'password' => 'password'])->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertJsonPath('id', $landlord->id)->assertJsonPath('dashboard', 'workspace');
        $this->getJson('/api/admin/overview')->assertForbidden();
    }
}
