<?php

namespace App\Jobs;

use App\Models\AiDraft;
use App\Services\Ai\AiProblem;
use App\Services\Ai\Writer;
use App\Services\Study\Notifier;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class WriteDraft implements ShouldQueue
{
    use Queueable;

    public int $tries = 1; // every try costs money

    public function __construct(private readonly int $id, private readonly bool $publish = false)
    {
        $this->onQueue('slow');
    }

    public function handle(Writer $writer, Notifier $notifier): void
    {
        $draft = AiDraft::where('status', 'working')->find($this->id);
        if (! $draft) {
            return;
        }
        try {
            $writer->run($draft);
            if ($this->publish) {
                $saved = $writer->publish($draft)['saved'];
                $notifier->admins('New AI questions added', "{$saved} questions on {$draft->input['subject']} are in the daily quiz.", '/admin/ai', "ai:{$draft->id}");
            } else {
                $notifier->admins($draft->kind === 'lesson' ? 'Your AI lesson is ready' : 'Your AI questions are ready', 'Check them and add them to the site.', '/admin/ai', "ai:{$draft->id}");
            }
        } catch (\Throwable $e) {
            $e instanceof AiProblem || report($e);
            $draft->update(['status' => 'failed', 'error' => $e instanceof AiProblem ? $e->getMessage() : 'Something went wrong. Please try again.']);
        }
    }

    public function failed(): void
    {
        AiDraft::where('id', $this->id)->where('status', 'working')->update(['status' => 'failed', 'error' => 'Something went wrong. Please try again.']);
    }
}
