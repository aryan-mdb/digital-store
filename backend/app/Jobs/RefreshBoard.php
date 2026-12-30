<?php

namespace App\Jobs;

use App\Services\Study\OfficialUpdates;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RefreshBoard implements ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $board, private readonly bool $force = false)
    {
        $this->onQueue('slow'); // messages go first
    }

    public function handle(OfficialUpdates $updates): void
    {
        $updates->refresh($this->board, $this->force);
    }
}
