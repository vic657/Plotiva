<?php

use App\Http\Controllers\PlatformAdminController;
use App\Http\Controllers\OperatorAccountController;
use App\Http\Controllers\PlotWorkspaceController;
use App\Http\Controllers\TenantPortalController;
use App\Models\UnitOccupancy;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => ['status' => 'ok']);

Route::get('/user', function (Request $request) {
    $user = $request->user();
    $dashboard = match (true) {
        $user->is_platform_admin => 'admin',
        in_array($user->operator_role, ['landlord', 'agent'], true) => 'workspace',
        UnitOccupancy::where('tenant_user_id', $user->id)->whereHas('rentalUnit.plot')->exists() => 'tenant',
        default => null,
    };

    return response()->json($user->toArray() + ['dashboard' => $dashboard])
        ->header('Cache-Control', 'no-store, private');
})->middleware('auth:sanctum');

Route::prefix('tenant')->middleware('auth:sanctum')->group(function () {
    Route::get('/tenancies', [TenantPortalController::class, 'tenancies']);
    Route::get('/tenancies/{occupancy}/report', [TenantPortalController::class, 'report'])->whereNumber('occupancy');
});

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
    Route::get('/plots/{plot}/units/{unit}/occupancies', [PlotWorkspaceController::class, 'occupancyHistory'])->whereNumber(['plot', 'unit']);
    Route::post('/plots/{plot}/units/{unit}/occupancies', [PlotWorkspaceController::class, 'moveIn'])->whereNumber(['plot', 'unit']);
    Route::patch('/plots/{plot}/units/{unit}/occupancies/{occupancy}/move-out', [PlotWorkspaceController::class, 'moveOut'])->whereNumber(['plot', 'unit', 'occupancy']);
    Route::get('/plots/{plot}/units/{unit}/occupancies/{occupancy}/report', [PlotWorkspaceController::class, 'householdReport'])->whereNumber(['plot', 'unit', 'occupancy']);
    Route::post('/plots/{plot}/units/{unit}/occupancies/{occupancy}/report', [PlotWorkspaceController::class, 'recordHouseholdEntry'])->whereNumber(['plot', 'unit', 'occupancy']);
    Route::post('/plots/{plot}/units/{unit}/occupancies/{occupancy}/invite', [PlotWorkspaceController::class, 'issueTenantInvite'])->whereNumber(['plot', 'unit', 'occupancy']);
    Route::delete('/plots/{plot}/units/{unit}/occupancies/{occupancy}/invite', [PlotWorkspaceController::class, 'revokeTenantInvite'])->whereNumber(['plot', 'unit', 'occupancy']);
});
