<?php

namespace App\Http\Controllers;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PlatformAdminController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        return response()->json([
            'administrator' => $request->user()->only(['name', 'email']),
            'organizations' => Organization::count(),
            'active_organizations' => Organization::where('status', 'active')->count(),
            'users' => User::count(),
            'recent_organizations' => Organization::latest('id')->limit(5)->get(),
        ]);
    }

    public function organizations(): JsonResponse
    {
        return response()->json(Organization::latest('id')->paginate(15));
    }

    public function users(): JsonResponse
    {
        return response()->json(User::latest('id')->paginate(15, ['id', 'name', 'email', 'created_at']));
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(Organization::create($this->validateOrganization($request)), 201);
    }

    public function update(Request $request, string $organization): JsonResponse
    {
        $record = Organization::findOrFail($organization);
        $record->update($this->validateOrganization($request));

        return response()->json($record);
    }

    private function validateOrganization(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_email' => ['required', 'email', 'max:255'],
            'status' => ['required', Rule::in(['active', 'archived'])],
        ]);
    }
}
