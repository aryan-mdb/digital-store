<?php

namespace App\Services\Study;

use App\Models\User;
use App\Models\UserNotification;

/** In-app notifications. Respects each user's switches and never repeats a dedupe key. */
class Notifier
{
    /** Types a user may switch off; anything else (payments, account) is always delivered. */
    public const OPTIONAL = ['message', 'community', 'doubt', 'exam'];

    public function send(User $user, string $type, string $title, ?string $body = null, ?string $link = null, ?string $dedupeKey = null): void
    {
        $prefs = $user->profile?->notification_prefs ?? [];

        if (in_array($type, self::OPTIONAL, true) && ($prefs[$type] ?? true) === false) {
            return;
        }

        $row = ['type' => $type, 'title' => mb_substr($title, 0, 250), 'body' => $body ? mb_substr($body, 0, 480) : null, 'link' => $link];

        if ($dedupeKey) {
            // Same event again: refresh it (and mark unread) rather than stacking copies.
            UserNotification::updateOrCreate(['user_id' => $user->id, 'dedupe_key' => $dedupeKey], [...$row, 'read_at' => null, 'created_at' => now()]);

            return;
        }

        UserNotification::create(['user_id' => $user->id, ...$row]);
    }
}
