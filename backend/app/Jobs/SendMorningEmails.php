<?php

namespace App\Jobs;

use App\Models\StudentProfile;
use App\Services\Notify\Emailer;
use App\Services\Study\OfficialUpdates;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Yesterday's exam news, for people who asked for it. */
class SendMorningEmails implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function __construct()
    {
        $this->onQueue('slow');
    }

    public function handle(Emailer $email): void
    {
        $news = DB::table('official_updates')->where('kind', '!=', 'schedule')->where('found_at', '>', now()->subDay())
            ->where(fn ($q) => $q->whereNull('published_on')->orWhere('published_on', '>', now()->subDays(4)->toDateString())) // a board read for the first time brings its history
            ->orderByRaw("CASE WHEN kind = 'notice' THEN 1 ELSE 0 END")->orderByDesc('id')->limit(12)->get();
        if ($news->isEmpty() || ! $email->ready()) {
            return;
        }
        $soon = DB::table('official_updates')->whereBetween('event_on', [now()->toDateString(), now()->addDays(30)->toDateString()])->orderBy('event_on')->limit(5)->get();
        $text = $news->map(fn ($n) => "• {$n->board}: {$n->title}")->implode("\n")
            .($soon->isNotEmpty() ? "\n\nPapers in the next 30 days:\n".$soon->map(fn ($n) => '• '.Carbon::parse($n->event_on)->format('j M').": {$n->board}, {$n->title}")->implode("\n") : '');

        StudentProfile::where('notification_prefs->email_updates', true)->with('user')->limit(200)->get()->each(function ($p) use ($email, $text) {
            if ($p->user?->email && $p->user->status === 'active') {
                try {
                    $email->notice($p->user->email, 'Exam updates for '.now('Asia/Kolkata')->format('j F'), $text, 'See all updates', '/updates');
                } catch (\Throwable $e) {
                    report($e);
                }
            }
        });
    }
}
