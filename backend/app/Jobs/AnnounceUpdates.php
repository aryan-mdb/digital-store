<?php

namespace App\Jobs;

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\Notify\PushSender;
use App\Services\Study\Notifier;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

/** Tells students that a board has published an answer key, result, admit card or exam date. */
class AnnounceUpdates implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    private const WORDS = [
        'answer_key' => ['en' => 'Answer key', 'hi' => 'उत्तर कुंजी', 'pa' => 'ਉੱਤਰ ਕੁੰਜੀ'],
        'result' => ['en' => 'Result', 'hi' => 'परिणाम', 'pa' => 'ਨਤੀਜਾ'],
        'admit_card' => ['en' => 'Admit card', 'hi' => 'एडमिट कार्ड', 'pa' => 'ਐਡਮਿਟ ਕਾਰਡ'],
        'exam_date' => ['en' => 'Exam date', 'hi' => 'परीक्षा की तारीख', 'pa' => 'ਪ੍ਰੀਖਿਆ ਦੀ ਤਾਰੀਖ'],
    ];

    /** @param list<int> $ids */
    public function __construct(private readonly string $board, private readonly array $ids)
    {
    }

    public function handle(PushSender $push): void
    {
        $items = DB::table('official_updates')->whereIn('id', $this->ids)->orderBy('id')->get(['id', 'kind', 'title']);
        if ($items->isEmpty()) {
            return;
        }
        $top = $items->last();
        $more = $items->count() - 1;
        $link = '/updates?board='.rawurlencode($this->board);
        $title = fn (string $lang) => "{$this->board}: ".(self::WORDS[$top->kind][$lang] ?? self::WORDS[$top->kind]['en']).($more ? " +{$more}" : '');
        $body = mb_substr($top->title, 0, 300);
        $key = "updates:{$this->board}:{$top->id}";

        User::where('status', User::STATUS_ACTIVE)->where('last_seen_at', '>', now()->subDays(30))->with('profile')->chunkById(200, function ($users) use ($title, $body, $link, $key) {
            DB::table('user_notifications')->insertOrIgnore($users->filter(fn ($u) => Notifier::wants($u, 'updates'))->map(fn ($u) => [
                'user_id' => $u->id, 'type' => 'updates', 'title' => $title($u->profile?->language ?? 'en'), 'body' => $body, 'link' => $link, 'dedupe_key' => $key, 'created_at' => now(), 'updated_at' => now(),
            ])->all());
        });

        PushSubscription::where('exam_updates', true)->chunkById(100, function ($devices) use ($push, $title, $body, $link, $key) {
            $users = User::with('profile')->findMany($devices->pluck('user_id')->filter())->keyBy('id');
            $devices->filter(fn ($d) => ! $d->user_id || (isset($users[$d->user_id]) && Notifier::wants($users[$d->user_id], 'updates')))
                ->groupBy(fn ($d) => $users[$d->user_id]?->profile?->language ?? 'en')
                ->each(fn ($group, $lang) => $push->send($group, ['title' => $title($lang), 'body' => $body, 'link' => $link, 'tag' => $key]));
        });
    }
}
