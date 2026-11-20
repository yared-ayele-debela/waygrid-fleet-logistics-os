<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect('/docs'));

Route::get('/docs', fn () => redirect('/docs/api'));
