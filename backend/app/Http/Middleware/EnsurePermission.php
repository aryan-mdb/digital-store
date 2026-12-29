<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Usage: ->middleware('permission:exams.manage'). Any one of the listed permissions is enough. */
class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $held = $request->user()?->permissions() ?? [];

        if (! array_intersect($permissions, $held)) {
            return response()->json([
                'success' => false,
                'message' => 'You do not have permission to access this resource.',
                'errors' => null,
            ], 403);
        }

        return $next($request);
    }
}
