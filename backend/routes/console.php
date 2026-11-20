<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('haulora:run-compliance-checks')
    ->dailyAt('06:00')
    ->withoutOverlapping();
