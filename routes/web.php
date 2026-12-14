<?php

use App\Http\Controllers\SessionController;
use App\Http\Controllers\TenantPortalController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::post('/login', [SessionController::class, 'store'])->middleware('throttle:5,1');
Route::post('/logout', [SessionController::class, 'destroy']);
Route::post('/tenant-invitations/accept', [TenantPortalController::class, 'accept'])
    ->middleware('throttle:10,1');
