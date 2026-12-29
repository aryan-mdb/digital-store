<?php

namespace App\Support;

use App\Models\User;

/** The only shape in which one user's details are shown to another — never email or phone. */
final class PublicUser
{
    public static function of(?User $user): array
    {
        if (! $user) {
            return ['id' => null, 'name' => 'Deleted user', 'avatar_url' => null, 'badge' => null, 'online' => false];
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'avatar_url' => $user->avatarUrl(),
            'badge' => $user->isAdmin() ? 'admin' : $user->staffRoles->first()?->name,
            'online' => (bool) $user->last_seen_at?->gt(now()->subMinutes(2)),
        ];
    }
}
