<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class OperatorAccountController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower($request->string('email')->trim()->toString())]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'max:72', 'confirmed', Password::min(12)],
            'role' => ['required', Rule::in(['landlord', 'agent'])],
        ]);

        $user = new User(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
        $user->operator_role = $data['role'];
        $user->save();

        return response()->json(['name' => $user->name, 'email' => $user->email, 'role' => $user->operator_role], 201);
    }
}
