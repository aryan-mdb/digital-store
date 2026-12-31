<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Auth\GoogleIdToken;
use App\Services\Referral\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GoogleController extends Controller
{
    use ApiResponse;

    public function __invoke(Request $request, GoogleIdToken $tokens, ReferralService $referrals)
    {
        $data = $request->validate([
            'credential' => 'required|string|max:5000', 'referral_code' => 'nullable|string|max:12',
            'password' => 'nullable|string|max:200', 'replace_password' => 'nullable|boolean',
        ]);
        if (blank(config('services.google.client_id'))) {
            return $this->error('Google sign-in is not set up yet.', null, 503);
        }
        $google = $tokens->verify($data['credential']);
        if (! $google) {
            return $this->error('Google could not confirm this sign-in. Please try again.', null, 422);
        }

        return DB::transaction(function () use ($request, $data, $google, $referrals) {
            $user = User::withTrashed()->where('google_id', $google['id'])->lockForUpdate()->first()
                ?? User::withTrashed()->where('email', $google['email'])->lockForUpdate()->first();

            if ($user && ($user->trashed() || ! $user->isActive())) {
                return $this->error('This account is unavailable. Please contact support.', null, 403);
            }
            if ($user && ! $user->google_id) {
                // Sign-up does not prove who owns an address, so an account under this email may have been
                // made by someone else. Its password joins the two; without it, Google's word replaces the password.
                if (! $google['owns_email']) {
                    return $this->error('This email already has an account. Log in with your password.', null, 422);
                }
                if (! $user->email_verified_at && empty($data['replace_password'])) {
                    if (empty($data['password'])) {
                        return $this->error('This email already has a AB Study Hub password.', ['link' => ['Enter it once to connect Google.']], 409);
                    }
                    if (! Hash::check($data['password'], $user->password)) {
                        throw ValidationException::withMessages(['password' => 'That password is not right.']);
                    }
                } elseif (! $user->email_verified_at) {
                    $user->tokens()->delete();
                    $user->forceFill(['password' => Hash::make(Str::random(64)), 'has_password' => false]);
                }
            } elseif ($user && $user->google_id !== $google['id']) {
                return $this->error('This email is connected to another Google account.', null, 422);
            }
            if (! $user) {
                $user = User::create([
                    'name' => $google['name'], 'email' => $google['email'], 'password' => Hash::make(Str::random(64)),
                    'role' => User::ROLE_BASIC_USER, 'status' => User::STATUS_ACTIVE, 'referral_code' => $referrals->generateUniqueCode(),
                ]);
                $user->has_password = false;
                $referrals->attachReferral($user, $data['referral_code'] ?? null);
            }
            $user->google_id = $google['id'];
            if ($user->email === $google['email']) {
                $user->email_verified_at ??= now();
            }
            $user->save();

            return $this->success([
                'user' => new UserResource($user), 'token' => $user->createToken(AuthController::deviceName($request))->plainTextToken,
            ], 'Login successful');
        });
    }
}
