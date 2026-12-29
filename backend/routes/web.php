<?php

use App\Http\Controllers\MediaController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/media/products/{product}/thumbnail', [MediaController::class, 'productThumbnail']);
Route::get('/media/categories/{category}/image', [MediaController::class, 'categoryImage']);
Route::get('/media/sliders/{slider}/image', [MediaController::class, 'sliderImage']);
Route::get('/media/users/{user}/avatar', [MediaController::class, 'avatar']);
