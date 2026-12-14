<?php

namespace App\Http\Controllers;

use App\Models\Plot;
use App\Models\RentalUnit;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PlotWorkspaceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless(in_array($user->operator_role, ['landlord', 'agent'], true), 403);
        $plots = $user->plots()->withCount('units')->orderBy('name')->get();

        return response()->json(['name' => $user->name, 'role' => $user->operator_role, 'plots' => $plots]);
    }

    public function createPlot(Request $request): JsonResponse
    {
        $landlord = $request->user();
        abort_unless($landlord->operator_role === 'landlord', 403);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'location' => ['required', 'string', 'max:255'],
        ]);

        $plot = DB::transaction(function () use ($data, $landlord) {
            $plot = Plot::create($data);
            $landlord->plots()->attach($plot->id, ['role' => 'landlord']);

            return $plot;
        });

        return response()->json($plot, 201);
    }

    public function deletePlot(Request $request, string $plot): Response
    {
        $this->ownedPlot($request, $plot)->delete();

        return response()->noContent();
    }

    public function agents(Request $request, string $plot): JsonResponse
    {
        $this->ownedPlot($request, $plot);

        return response()->json(User::whereHas('plots', fn ($query) => $query->whereKey($plot)->where('plot_user.role', 'agent'))
            ->orderBy('name')->get(['id', 'name', 'email']));
    }

    public function assignAgent(Request $request, string $plot): JsonResponse
    {
        $this->ownedPlot($request, $plot);
        $data = $request->validate(['email' => ['required', 'email', 'max:255']]);
        $agent = User::where('operator_role', 'agent')->where('email', Str::lower($data['email']))->first();
        if (! $agent) {
            throw ValidationException::withMessages(['email' => 'No registered agent account was found for that email.']);
        }

        DB::table('plot_user')->upsert([
            ['plot_id' => $plot, 'user_id' => $agent->id, 'role' => 'agent'],
        ], ['plot_id', 'user_id'], ['user_id']);

        return response()->json($agent->only(['id', 'name', 'email']));
    }

    public function removeAgent(Request $request, string $plot, string $agent): JsonResponse
    {
        $this->ownedPlot($request, $plot);
        DB::table('plot_user')->where(['plot_id' => $plot, 'user_id' => $agent, 'role' => 'agent'])->delete();

        return response()->json(null, 204);
    }

    public function units(Request $request, string $plot): JsonResponse
    {
        return response()->json($this->assignedPlot($request, $plot)->units()
            ->withExists('activeOccupancy as occupied')->orderBy('door_number')->get());
    }

    public function occupancyHistory(Request $request, string $plot, string $unit): JsonResponse
    {
        $rental = $this->assignedPlot($request, $plot)->units()->findOrFail($unit);

        return response()->json($rental->occupancies()->latest('move_in')->latest('id')->get());
    }

    public function householdReport(Request $request, string $plot, string $unit, string $occupancy): JsonResponse
    {
        $stay = $this->assignedPlot($request, $plot)->units()->findOrFail($unit)->occupancies()->findOrFail($occupancy);

        return response()->json($stay->householdReport())
            ->header('Cache-Control', 'no-store, private');
    }

    public function recordHouseholdEntry(Request $request, string $plot, string $unit, string $occupancy): JsonResponse
    {
        $stay = $this->assignedPlot($request, $plot)->units()->findOrFail($unit)->occupancies()->findOrFail($occupancy);
        $data = $request->validate([
            'request_key' => ['required', 'uuid'],
            'category' => ['required', Rule::in($stay->billingCategories())],
            'kind' => ['required', Rule::in(['charge', 'payment'])],
            'amount' => ['required', 'regex:/^\d{1,9}(?:\.\d{1,2})?$/D', 'numeric', 'gt:0'],
            'entry_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.$stay->move_in, 'before_or_equal:'.now('Africa/Nairobi')->toDateString()],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        [$whole, $fraction] = array_pad(explode('.', (string) $data['amount']), 2, '');
        $fields = [
            'category' => $data['category'],
            'kind' => $data['kind'],
            'amount_cents' => (int) $whole * 100 + (int) str_pad($fraction, 2, '0'),
            'entry_date' => $data['entry_date'],
            'note' => $data['note'] ?? null,
        ];
        $entry = $stay->householdEntries()->firstOrCreate(['request_key' => $data['request_key']], $fields);
        abort_if($entry->only(array_keys($fields)) !== $fields, 409, 'This entry was already saved with different details.');

        return response()->json($entry, $entry->wasRecentlyCreated ? 201 : 200);
    }

    public function moveIn(Request $request, string $plot, string $unit): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);
        $data = $request->validate([
            'tenant_name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:255'],
            'move_in' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Africa/Nairobi')->toDateString()],
        ]);

        try {
            $occupancy = DB::transaction(function () use ($record, $unit, $data) {
                $rental = $record->units()->lockForUpdate()->findOrFail($unit);
                if ($rental->activeOccupancy()->exists()) {
                    throw ValidationException::withMessages(['unit' => 'This unit already has an active tenant.']);
                }
                $lastMoveOut = $rental->occupancies()->max('move_out');
                if ($lastMoveOut !== null && $data['move_in'] < $lastMoveOut) {
                    throw ValidationException::withMessages(['move_in' => 'The move-in date cannot be before the previous tenant moved out.']);
                }

                return $rental->occupancies()->create($data + [
                    'active_unit_id' => $rental->id,
                    'rent_period' => $rental->rent_period,
                ]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['unit' => 'This unit already has an active tenant.']);
        }

        return response()->json($occupancy, 201);
    }

    public function issueTenantInvite(Request $request, string $plot, string $unit, string $occupancy): JsonResponse
    {
        $rental = $this->assignedPlot($request, $plot)->units()->findOrFail($unit);
        $data = $request->validate(['email' => ['required', 'email', 'max:255']]);
        $token = bin2hex(random_bytes(32));
        $expires = now()->addDays(3);
        $saved = $rental->occupancies()->whereKey($occupancy)->whereNull('move_out')->whereNull('tenant_user_id')
            ->update(['email' => Str::lower($data['email']), 'invite_hash' => hash('sha256', $token), 'invite_expires_at' => $expires]);
        abort_if($saved !== 1, 409, 'Only active, unclaimed tenancies can be invited.');

        return response()->json(['token' => $token, 'expires_at' => $expires->toISOString()])
            ->header('Cache-Control', 'no-store, private');
    }

    public function revokeTenantInvite(Request $request, string $plot, string $unit, string $occupancy): Response
    {
        $stay = $this->assignedPlot($request, $plot)->units()->findOrFail($unit)->occupancies()->findOrFail($occupancy);
        $stay->forceFill(['invite_hash' => null, 'invite_expires_at' => null])->save();

        return response()->noContent();
    }

    public function moveOut(Request $request, string $plot, string $unit, string $occupancy): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);
        $data = $request->validate([
            'move_out' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Africa/Nairobi')->toDateString()],
        ]);

        $stay = DB::transaction(function () use ($record, $unit, $occupancy, $data) {
            $rental = $record->units()->lockForUpdate()->findOrFail($unit);
            $stay = $rental->activeOccupancy()->findOrFail($occupancy);
            if ($data['move_out'] < $stay->move_in) {
                throw ValidationException::withMessages(['move_out' => 'The move-out date cannot be before move-in.']);
            }
            $stay->forceFill($data + ['active_unit_id' => null, 'invite_hash' => null, 'invite_expires_at' => null])->save();

            return $stay;
        });

        return response()->json($stay);
    }

    public function blocks(Request $request, string $plot): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);

        return response()->json(DB::table('plot_blocks')->where('plot_id', $record->id)->orderBy('name')->pluck('name'));
    }

    public function createBlock(Request $request, string $plot): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);
        $data = $request->validate(['name' => ['required', 'string', 'max:80']]);
        $name = Str::upper($data['name']);
        $this->registerBlock($record, $name);

        return response()->json(['name' => $name], 201);
    }

    public function store(Request $request, string $plot): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);

        $data = $this->validateUnit($request, $record);
        $unit = DB::transaction(function () use ($record, $data) {
            $this->registerBlock($record, $data['block']);

            return $record->units()->create($data);
        });

        return response()->json($unit, 201);
    }

    public function storeBulk(Request $request, string $plot): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);
        $data = $request->validate([
            'block' => ['nullable', 'string', 'max:80'],
            'units' => ['required', 'array', 'list', 'min:1', 'max:1000'],
            'units.*' => ['required', 'array:door_number,label,floor,rent_amount,rent_period,monthly_rent,unit_type'],
            'units.*.door_number' => ['required', 'string', 'max:60', 'distinct:ignore_case'],
            'units.*.label' => ['nullable', 'string', 'max:100'],
            'units.*.unit_type' => ['nullable', 'string', 'max:60'],
            'units.*.floor' => ['required', 'integer', 'between:-20,250'],
            'units.*.rent_amount' => ['required_without:units.*.monthly_rent', 'integer', 'between:0,100000000'],
            'units.*.monthly_rent' => ['required_without:units.*.rent_amount', 'integer', 'between:0,100000000'],
            'units.*.rent_period' => ['sometimes', 'required', Rule::in(RentalUnit::RENT_PERIODS)],
        ]);

        $block = Str::upper($data['block'] ?? '');
        $now = now();
        $rows = [];
        foreach ($data['units'] as $index => $unit) {
            $rent = $this->rentFields($unit, null, "units.{$index}.rent_period");
            $rows[] = [
                'plot_id' => $record->id,
                'block' => $block,
                'door_number' => $unit['door_number'],
                'label' => $unit['label'] ?? null,
                'unit_type' => $unit['unit_type'] ?? null,
                'floor' => $unit['floor'],
                ...$rent,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        try {
            DB::transaction(function () use ($rows, $record, $block) {
                $this->registerBlock($record, $block);
                foreach (array_chunk($rows, 100) as $chunk) {
                    DB::table('rental_units')->insert($chunk);
                }
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'units' => 'A door number in this batch already exists in the selected block. Review the door labels or choose a different block.',
            ]);
        }

        return response()->json(['created' => count($rows), 'block' => $block], 201);
    }

    public function update(Request $request, string $plot, string $unit): JsonResponse
    {
        $record = $this->assignedPlot($request, $plot);
        $rental = $record->units()->findOrFail($unit);
        $data = $this->validateUnit($request, $record, $rental);
        DB::transaction(function () use ($record, $rental, $data) {
            $this->registerBlock($record, $data['block']);
            $rental->update($data);
        });

        return response()->json($rental);
    }

    private function assignedPlot(Request $request, string $plot): Plot
    {
        return $request->user()->plots()->whereKey($plot)->firstOrFail();
    }

    private function registerBlock(Plot $plot, string $name): void
    {
        if ($name !== '') {
            DB::table('plot_blocks')->insertOrIgnore(['plot_id' => $plot->id, 'name' => $name]);
        }
    }

    private function ownedPlot(Request $request, string $plot): Plot
    {
        abort_unless($request->user()->operator_role === 'landlord', 403);

        return $request->user()->plots()->wherePivot('role', 'landlord')->whereKey($plot)->firstOrFail();
    }

    private function validateUnit(Request $request, Plot $plot, ?RentalUnit $unit = null): array
    {
        $blockData = $request->validate(['block' => ['nullable', 'string', 'max:80']]);
        $block = array_key_exists('block', $blockData) ? Str::upper($blockData['block'] ?? '') : ($unit?->block ?? '');
        $unique = Rule::unique('rental_units', 'door_number')->where('plot_id', $plot->id)->where('block', $block);

        $data = $request->validate([
            'door_number' => ['required', 'string', 'max:60', $unit === null ? $unique : $unique->ignore($unit->id)],
            'label' => ['sometimes', 'nullable', 'string', 'max:100'],
            'unit_type' => ['sometimes', 'nullable', 'string', 'max:60'],
            'floor' => ['sometimes', 'nullable', 'integer', 'between:-20,250'],
            'rent_amount' => ['required_without:monthly_rent', 'integer', 'between:0,100000000'],
            'monthly_rent' => ['required_without:rent_amount', 'integer', 'between:0,100000000'],
            'rent_period' => ['sometimes', 'required', Rule::in(RentalUnit::RENT_PERIODS)],
        ], ['door_number.unique' => 'That door number already exists in this block.']);

        $rent = $this->rentFields($data, $unit);
        unset($data['monthly_rent']);

        return array_replace($data, $rent, ['block' => $block]);
    }

    private function rentFields(array $data, ?RentalUnit $unit, string $field = 'rent_period'): array
    {
        $type = array_key_exists('unit_type', $data) ? $data['unit_type'] : $unit?->unit_type;
        $hasRentAmount = isset($data['rent_amount']);
        $period = $data['rent_period'] ?? ($hasRentAmount ? ($unit?->rent_period ?? 'monthly') : 'monthly');

        if ($period !== 'monthly' && (! $hasRentAmount || ! RentalUnit::acceptsFlexibleRent($type))) {
            throw ValidationException::withMessages([$field => 'Daily and weekly rates are only available for BnB and studio units.']);
        }

        return ['rent_amount' => $data['rent_amount'] ?? $data['monthly_rent'], 'rent_period' => $period];
    }
}
