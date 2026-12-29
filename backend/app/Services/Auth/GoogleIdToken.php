<?php

namespace App\Services\Auth;

use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/** Checks the signed ID token that Google's sign-in button hands to the browser. */
class GoogleIdToken
{
    /** @return array{id: string, email: string, name: string, owns_email: bool}|null */
    public function verify(string $token): ?array
    {
        try {
            JWT::$leeway = 60;
            $claims = JWT::decode($token, JWK::parseKeySet($this->keys($token), 'RS256')); // signature and expiry
        } catch (\Throwable) {
            return null;
        }
        if (($claims->aud ?? null) !== config('services.google.client_id')
            || ! in_array($claims->iss ?? null, ['https://accounts.google.com', 'accounts.google.com'], true)
            || empty($claims->sub) || empty($claims->email) || ($claims->email_verified ?? false) !== true) {
            return null;
        }
        $email = Str::lower($claims->email);

        return [
            'id' => (string) $claims->sub, 'email' => $email, 'name' => Str::limit($claims->name ?? Str::before($email, '@'), 250, ''),
            // Google only vouches for the current owner of Gmail and Workspace addresses.
            'owns_email' => str_ends_with($email, '@gmail.com') || ! empty($claims->hd),
        ];
    }

    /** Google's public keys. Fetched again when a token names a key we have not seen, at most once a minute. */
    private function keys(string $token): array
    {
        $keyId = json_decode(JWT::urlsafeB64Decode(Str::before($token, '.')), true)['kid'] ?? null;
        $keys = Cache::get('google_jwks');
        if (! $keys || (! collect($keys['keys'])->contains('kid', $keyId) && Cache::add('google_jwks_refresh', 1, 60))) {
            $keys = Http::timeout(10)->get('https://www.googleapis.com/oauth2/v3/certs')->throw()->json();
            Cache::put('google_jwks', $keys, now()->addHours(6));
        }

        return $keys;
    }
}
