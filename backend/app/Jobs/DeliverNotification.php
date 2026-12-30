<?php

namespace App\Jobs;

use App\Models\PushSubscription;
use App\Models\UserNotification;
use App\Models\User;
use App\Services\Notify\Emailer;
use App\Services\Notify\PushSender;
use App\Services\Study\Notifier;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;

/** Takes one in-app notification to the person's phone and, if they are away, to their inbox. */
class DeliverNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 1; // a late repeat would be worse than a missed one

    /** Group posts can reach many people at once, so they stay on the phone and in the app. */
    private const BY_EMAIL = ['message' => 'Read and reply', 'doubt' => 'See the answer', 'payment' => 'See the order', 'admin' => 'Open'];

    public function __construct(private readonly int $id)
    {
    }

    public function handle(PushSender $push, Emailer $email): void
    {
        $note = UserNotification::find($this->id);
        $user = $note ? User::with('profile')->find($note->user_id) : null;
        if (! $user || $note->read_at) {
            return;
        }

        try {
            $push->send(PushSubscription::where('user_id', $user->id)->get(), ['title' => $note->title, 'body' => $note->body, 'link' => $note->link, 'tag' => $note->dedupe_key ?: "n{$note->id}"], $note->type === 'message' ? 'high' : 'normal');
        } catch (\Throwable $e) {
            report($e);
        }

        $away = ! $user->last_seen_at || $user->last_seen_at->lt(now()->subMinutes(10));
        if (! isset(self::BY_EMAIL[$note->type]) || ! $user->email || ! $away || ! $email->ready() || ! Notifier::wants($user, 'email')) {
            return;
        }
        // One email per chat or question every hour, however many messages arrive.
        if (Cache::add('emailed:'.$user->id.':'.($note->dedupe_key ?: $note->id), 1, now()->addHour())) {
            try {
                $email->notice($user->email, $note->title, (string) $note->body, self::BY_EMAIL[$note->type], $note->link);
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }
}
