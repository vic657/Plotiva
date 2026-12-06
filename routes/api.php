<?php

use App\Http\Controllers\PlatformAdminController;
use App\Http\Controllers\OperatorAccountController;
use App\Http\Controllers\PlotWorkspaceController;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => ['status' => 'ok']);

Route::get('/user', function (Request $request) {
    $user = $request->user();
    $dashboard = match (true) {
        $user->is_platform_admin => 'admin',
        in_array($user->operator_role, ['landlord', 'agent'], true) => 'workspace',
        default => null,
    };

    return response()->json($user->toArray() + ['dashboard' => $dashboard])
        ->header('Cache-Control', 'no-store, private');
})->middleware('auth:sanctum');

Route::prefix('admin')->middleware(['auth:sanctum', 'can:administer-platform'])->group(function () {
    Route::get('/overview', [PlatformAdminController::class, 'overview']);
    Route::get('/organizations', [PlatformAdminController::class, 'organizations']);
    Route::post('/organizations', [PlatformAdminController::class, 'store']);
    Route::put('/organizations/{organization}', [PlatformAdminController::class, 'update'])->whereNumber('organization');
    Route::get('/users', [PlatformAdminController::class, 'users']);
    Route::post('/operators', [OperatorAccountController::class, 'store']);
});

Route::prefix('workspace')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [PlotWorkspaceController::class, 'index']);
    Route::post('/plots', [PlotWorkspaceController::class, 'createPlot']);
    Route::delete('/plots/{plot}', [PlotWorkspaceController::class, 'deletePlot'])->whereNumber('plot');
    Route::get('/plots/{plot}/agents', [PlotWorkspaceController::class, 'agents'])->whereNumber('plot');
    Route::post('/plots/{plot}/agents', [PlotWorkspaceController::class, 'assignAgent'])->whereNumber('plot');
    Route::delete('/plots/{plot}/agents/{agent}', [PlotWorkspaceController::class, 'removeAgent'])->whereNumber(['plot', 'agent']);
    Route::get('/plots/{plot}/units', [PlotWorkspaceController::class, 'units'])->whereNumber('plot');
    Route::get('/plots/{plot}/blocks', [PlotWorkspaceController::class, 'blocks'])->whereNumber('plot');
    Route::post('/plots/{plot}/blocks', [PlotWorkspaceController::class, 'createBlock'])->whereNumber('plot');
    Route::post('/plots/{plot}/units', [PlotWorkspaceController::class, 'store'])->whereNumber('plot');
    Route::post('/plots/{plot}/units/bulk', [PlotWorkspaceController::class, 'storeBulk'])->whereNumber('plot');
    Route::put('/plots/{plot}/units/{unit}', [PlotWorkspaceController::class, 'update'])->whereNumber(['plot', 'unit']);
});
