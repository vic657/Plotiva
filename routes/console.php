<?php

use App\Models\User;

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Validator;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('plotiva:admin:create', function () {
    $input = [
        'name' => $this->ask('Administrator name'),
        'email' => $this->ask('Administrator email'),
        'password' => $this->secret('Password (at least 12 characters)'),
        'password_confirmation' => $this->secret('Confirm password'),
    ];

    $validator = Validator::make($input, [
        'name' => ['required', 'string', 'max:255'],
        'email' => ['required', 'email', 'max:255', 'unique:users,email'],
        'password' => ['required', 'string', 'min:12', 'confirmed'],
    ]);

    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $error) {
            $this->error($error);
        }

        return 1;
    }

    $admin = new User($validator->validated());
    $admin->is_platform_admin = true;
    $admin->save();
    $this->info('Platform administrator created.');

    return 0;
})->purpose('Create a Plotiva platform administrator');
