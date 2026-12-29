<?php

use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\Admin\PaymentController as AdminPaymentController;
use App\Http\Controllers\Api\Admin\ReferralSettingController as AdminReferralSettingController;
use App\Http\Controllers\Api\Admin\StoreSettingController as AdminStoreSettingController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Auth\GoogleController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Http\Controllers\Api\CareerApplicationController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DownloadController;
use App\Http\Controllers\Api\GameScoreController;
use App\Http\Controllers\Api\JobOpeningController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\RazorpayController;
use App\Http\Controllers\Api\SiteSettingsController;
use App\Http\Controllers\Api\SliderController;
use App\Http\Controllers\Api\ReferralController;
use App\Http\Controllers\Api\WalletController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public
|--------------------------------------------------------------------------
*/
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
Route::post('/auth/google', GoogleController::class)->middleware('throttle:auth');
Route::post('/password/code', [PasswordResetController::class, 'send'])->middleware('throttle:auth');
Route::post('/password/reset', [PasswordResetController::class, 'reset'])->middleware('throttle:auth');

Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{product:slug}', [ProductController::class, 'show']);

Route::get('/site-settings', SiteSettingsController::class);
Route::get('/games/leaderboard', [GameScoreController::class, 'leaderboard']);
Route::get('/careers/openings', [JobOpeningController::class, 'index']);
Route::post('/careers/applications', [CareerApplicationController::class, 'store'])->middleware('throttle:5,1,careers-applications:');
Route::get('/sliders', [SliderController::class, 'index']);
Route::post('/track-order', [OrderController::class, 'track'])->middleware('throttle:10,1,track-order:');

// Provider webhooks — authenticated by signature header, not Sanctum.
Route::post('/payments/crypto/webhook', [PaymentController::class, 'webhook']);
Route::post('/payments/razorpay/webhook', [RazorpayController::class, 'webhook']);

/*
|--------------------------------------------------------------------------
| Authenticated (any active role)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::put('/change-password', [AuthController::class, 'changePassword']);

    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::post('/orders', [OrderController::class, 'store'])->middleware('role:basic_user');

    Route::post('/payments/crypto/{order}', [PaymentController::class, 'create'])->middleware('role:basic_user');
    Route::get('/payments/crypto/{payment}', [PaymentController::class, 'show']);

    Route::post('/payments/razorpay/{order}', [RazorpayController::class, 'create'])->middleware('role:basic_user');
    Route::post('/payments/razorpay/{order}/verify', [RazorpayController::class, 'verify'])->middleware('role:basic_user');

    Route::post('/payments/razorpay/{order}/reconcile', [RazorpayController::class, 'reconcile'])->middleware(['role:basic_user', 'throttle:10,1,payments-razorpay-reconcile:']);

    Route::get('/downloads/{orderItem}', DownloadController::class);

    Route::get('/wallet', [WalletController::class, 'show']);
    Route::get('/wallet/transactions', [WalletController::class, 'transactions']);

    Route::get('/referrals', [ReferralController::class, 'show']);

    Route::post('/games/scores', [GameScoreController::class, 'store'])->middleware('throttle:30,1,games-scores:');
});

/*
|--------------------------------------------------------------------------
| Admin only
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/dashboard', AdminDashboardController::class);

    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
    Route::patch('/categories/{category}/toggle-status', [CategoryController::class, 'toggleStatus']);


    Route::get('/orders', [AdminOrderController::class, 'index']);
    Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
    Route::post('/orders/{order}/tracking', [AdminOrderController::class, 'updateTracking']);
    Route::post('/orders/{order}/location', [AdminOrderController::class, 'updateLocation']);
    Route::patch('/orders/{order}/mark-cod-paid',[AdminOrderController::class, 'markCodPaid']);

    Route::get('/sliders', [SliderController::class, 'adminIndex']);
    Route::post('/sliders', [SliderController::class, 'store']);
    Route::put('/sliders/{slider}', [SliderController::class, 'update']);
    Route::patch('/sliders/{slider}/toggle-status', [SliderController::class, 'toggleStatus']);
    Route::delete('/sliders/{slider}', [SliderController::class, 'destroy']);

    Route::get('/payments', [AdminPaymentController::class, 'index']);
    Route::get('/transactions', [AdminPaymentController::class, 'index']);
    Route::get('/payments/{payment}', [AdminPaymentController::class, 'show']);

    Route::get('/users', [AdminUserController::class, 'index']);
    Route::get('/users/{user}', [AdminUserController::class, 'show']);
    Route::get('/users/{user}/orders', [AdminUserController::class, 'orders']);
    Route::put('/users/{user}', [AdminUserController::class, 'update']);
    Route::delete('/users/{user}', [AdminUserController::class, 'destroy']);

    Route::get('/job-openings', [JobOpeningController::class, 'adminIndex']);
    Route::post('/job-openings', [JobOpeningController::class, 'store']);
    Route::put('/job-openings/{opening}', [JobOpeningController::class, 'update']);
    Route::patch('/job-openings/{opening}/toggle-status', [JobOpeningController::class, 'toggleStatus']);
    Route::delete('/job-openings/{opening}', [JobOpeningController::class, 'destroy']);

    Route::get('/career-applications', [CareerApplicationController::class, 'index']);
    Route::patch('/career-applications/{application}', [CareerApplicationController::class, 'updateStatus']);
    Route::get('/career-applications/{application}/cv', [CareerApplicationController::class, 'cv']);
    Route::delete('/career-applications/{application}', [CareerApplicationController::class, 'destroy']);

    Route::get('/settings/referral', [AdminReferralSettingController::class, 'show']);
    Route::put('/settings/referral', [AdminReferralSettingController::class, 'update']);

    Route::get('/settings/store', [AdminStoreSettingController::class, 'show']);
    Route::put('/settings/store', [AdminStoreSettingController::class, 'update']);
    Route::put('/settings/razorpay', [AdminStoreSettingController::class, 'updateRazorpayKeys']);
});

require __DIR__.'/study.php';
