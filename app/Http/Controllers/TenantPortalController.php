<?php

namespace App\Http\Controllers;

use App\Models\UnitOccupancy;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class TenantPortalController extends Controller
{
    public function accept(Request $request): JsonResponse
    {
        $account = Auth::guard('web')->user();
        $rules = ['token' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/D']];
        if ($account === null) {
            $rules += [
                'email' => ['required', 'email', 'max:255'],
                'password' => ['required', 'string', 'max:72', 'confirmed', Password::min(12)],
            ];
        }
        $data = $request->validate($rules);
        $email = Str::lower($account?->email ?? $data['email']);

        try {
            $tenant = DB::transaction(function () use ($data, $account, $email) {
                $stay = UnitOccupancy::where('invite_hash', hash('sha256', $data['token']))
                    ->whereNull('move_out')->whereNull('tenant_user_id')->whereHas('rentalUnit.plot')
                    ->lockForUpdate()->first();

                if (! $stay || ! $stay->invite_expires_at?->isFuture() || $stay->email !== $email) {
                    throw ValidationException::withMessages(['invite' => 'This link is unavailable for that email. Ask your property manager for a new invitation.']);
                }
                if ($account && ($account->is_platform_admin || $account->operator_role !== null)) {
                    throw ValidationException::withMessages(['email' => 'Use a tenant account to accept this invitation.']);
                }
                if ($account === null && User::where('email', $email)->exists()) {
                    throw ValidationException::withMessages(['email' => 'Sign in with your existing account to accept this invitation.']);
                }

                $tenant = $account ?? User::create(['name' => $stay->tenant_name, 'email' => $email, 'password' => $data['password']]);
                $stay->forceFill([
                    'tenant_user_id' => $tenant->id,
                    'invite_hash' => null,
                    'invite_expires_at' => null,
                ])->save();

                return $tenant;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => 'Sign in with your existing account to accept this invitation.']);
        }

        if ($account === null) {
            Auth::guard('web')->login($tenant);
            $request->session()->regenerate();
        }

        return response()->json(['dashboard' => 'tenant'])->header('Cache-Control', 'no-store, private');
    }

    public function tenancies(Request $request): JsonResponse
    {
        $stays = $this->accessibleTenancies($request)->with('rentalUnit.plot')
            ->orderByRaw('CASE WHEN move_out IS NULL THEN 0 ELSE 1 END')->latest('move_in')->get()
            ->map(fn (UnitOccupancy $stay) => [
                'id' => $stay->id,
                'tenant_name' => $stay->tenant_name,
                'move_in' => $stay->move_in,
                'move_out' => $stay->move_out,
                'property' => $stay->rentalUnit->plot->name,
                'door' => $stay->rentalUnit->door_number,
                'block' => $stay->rentalUnit->block,
            ]);

        return response()->json($stays)->header('Cache-Control', 'no-store, private');
    }

    public function report(Request $request, string $occupancy): JsonResponse
    {
        $stay = $this->accessibleTenancies($request)->findOrFail($occupancy);

        return response()->json($stay->householdReport())->header('Cache-Control', 'no-store, private');
    }

    private function accessibleTenancies(Request $request): Builder
    {
        return UnitOccupancy::where('tenant_user_id', $request->user()->id)->whereHas('rentalUnit.plot');
    }
}
