<?php

namespace App\Services\Study;

use App\Jobs\DeliverNotification;
use App\Models\User;
use App\Models\UserNotification;

/**
 * Tells people what happened: in the app at once, then on their phone and by email from the background worker.
 * Respects each user's switches and never repeats a dedupe key.
 */
class Notifier
{
    /** Types a user may switch off; anything else (payments, account, staff alerts) is always delivered. */
    public const OPTIONAL = ['message', 'community', 'doubt', 'exam', 'updates'];

    /** Switches with their starting position. "email" covers personal alerts; the morning exam email is asked for. */
    public const PREFS = ['message' => true, 'community' => true, 'doubt' => true, 'exam' => true, 'updates' => true, 'email' => true, 'email_updates' => false];

    public static function wants(User $user, string $pref): bool
    {
        return (bool) ($user->profile?->notification_prefs[$pref] ?? self::PREFS[$pref] ?? true);
    }

    public function send(User $user, string $type, string $title, ?string $body = null, ?string $link = null, ?string $dedupeKey = null): void
    {
        if (in_array($type, self::OPTIONAL, true) && ! self::wants($user, $type)) {
            return;
        }

        $row = ['type' => $type, 'title' => mb_substr($title, 0, 250), 'body' => $body ? mb_substr($body, 0, 480) : null, 'link' => $link];

        // Same event again: refresh it (and mark unread) rather than stacking copies.
        $note = $dedupeKey
            ? UserNotification::updateOrCreate(['user_id' => $user->id, 'dedupe_key' => $dedupeKey], [...$row, 'read_at' => null, 'created_at' => now()])
            : UserNotification::create(['user_id' => $user->id, ...$row]);

        DeliverNotification::dispatch($note->id)->afterCommit();
    }

    /** For things only the site's owner can deal with. */
    public function admins(string $title, ?string $body = null, ?string $link = null, ?string $dedupeKey = null): void
    {
        User::where('role', User::ROLE_ADMIN)->where('status', User::STATUS_ACTIVE)->with('profile')->get()
            ->each(fn ($admin) => $this->send($admin, 'admin', $title, $body, $link, $dedupeKey));
    }
}
