<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Rejects blocked/inactive accounts on every signed-in route and keeps last_seen_at fresh. */
class EnsureActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->status !== User::STATUS_ACTIVE) {
            return response()->json([
                'success' => false,
                'message' => 'Your account is '.$user->status.'. Contact support for assistance.',
                'errors' => null,
            ], 403);
        }

        if ($user && (! $user->last_seen_at || $user->last_seen_at->lt(now()->subMinute()))) {
            User::whereKey($user->id)->toBase()->update(['last_seen_at' => now()]);
        }

        return $next($request);
    }
}
