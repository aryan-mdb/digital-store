<?php

namespace App\Jobs;

use App\Services\Study\CurrentAffairs;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RefreshAffairs implements ShouldQueue
{
    use Queueable;

    public function __construct()
    {
        $this->onQueue('slow'); // messages go first
    }

    public function handle(CurrentAffairs $affairs): void
    {
        $affairs->refresh();
    }
}
