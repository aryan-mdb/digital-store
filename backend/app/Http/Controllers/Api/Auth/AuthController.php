<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Referral\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ReferralService $referrals)
    {
    }

    /** Shown in the account's device list. */
    public static function deviceName(Request $request): string
    {
        return mb_substr($request->userAgent() ?: 'Unknown device', 0, 190);
    }

    public function register(RegisterRequest $request)
    {
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => User::ROLE_BASIC_USER,
            'status' => User::STATUS_ACTIVE,
            'referral_code' => $this->referrals->generateUniqueCode(),
        ])->refresh();

        $this->referrals->attachReferral($user, $request->input('referral_code'));

        $token = $user->createToken(self::deviceName($request))->plainTextToken;

        return $this->success([
            'user' => new UserResource($user),
            'token' => $token,
        ], 'Registration successful', 201);
    }

    public function login(LoginRequest $request)
    {
        $user = User::where('email', $request->email)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => $user?->has_password === false ? 'This account uses Google. Choose “Sign in with Google”.' : 'The email or password is not right.',
            ]);
        }

        if ($user->status !== User::STATUS_ACTIVE) {
            return $this->error('Your account is '.$user->status.'. Contact support for assistance.', null, 403);
        }

        $token = $user->createToken(self::deviceName($request))->plainTextToken;

        return $this->success([
            'user' => new UserResource($user),
            'token' => $token,
        ], 'Login successful');
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return $this->success(null, 'Logged out successfully');
    }

    public function me(Request $request)
    {
        return $this->success(new UserResource($request->user()), 'OK');
    }

    public function updateProfile(UpdateProfileRequest $request)
    {
        $user = $request->user();
        $user->fill($request->only(['name', 'email']));
        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }
        $user->save();

        return $this->success(new UserResource($user), 'Profile updated successfully');
    }

    public function changePassword(ChangePasswordRequest $request)
    {
        $user = $request->user();
        $user->forceFill(['password' => Hash::make($request->password), 'has_password' => true])->save();
        $user->tokens()->whereKeyNot($user->currentAccessToken()->getKey())->delete();

        return $this->success(null, 'Password changed successfully');
    }
}
