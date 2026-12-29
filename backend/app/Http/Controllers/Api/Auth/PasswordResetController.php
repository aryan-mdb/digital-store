<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** "Forgot password": a six-digit code by email, exchanged for a new password. */
class PasswordResetController extends Controller
{
    use ApiResponse;

    public function send(Request $request)
    {
        $email = Str::lower(trim($request->validate(['email' => 'required|email|max:255'])['email']));
        if (app()->isProduction() && in_array(config('mail.default'), ['log', 'array'], true)) {
            return $this->error('Password reset by email is not set up yet. Please contact support.', null, 503);
        }
        $user = User::withTrashed()->where('email', $email)->first();
        if (! $user) {
            throw ValidationException::withMessages(['email' => 'No account found for this email. Please create an account first.']);
        }
        if ($user->trashed() || ! $user->isActive()) {
            return $this->error('This account is unavailable. Please contact support.', null, 403);
        }
        $key = 'password-code:'.hash('sha256', $email);
        if (! RateLimiter::attempt($key, 1, fn () => true, 60)) {
            $seconds = max(1, RateLimiter::availableIn($key));

            return $this->error("Please wait {$seconds} seconds before asking for another code.", null, 429)->header('Retry-After', (string) $seconds);
        }

        $code = (string) random_int(100000, 999999);
        try {
            Mail::raw('Your '.config('app.name')." password reset code is {$code}. It expires in 5 minutes. Do not share this code.",
                fn ($message) => $message->to($email)->subject('Your password reset code'));
        } catch (\Throwable) {
            return $this->error('The email could not be sent. Please try again later.', null, 503); // never log the code
        }
        $id = (string) Str::uuid();
        DB::table('otp_challenges')->where('expires_at', '<', now())->orWhere('identifier', $email)->delete();
        DB::table('otp_challenges')->insert([
            'id' => $id, 'channel' => 'email', 'identifier' => $email, 'purpose' => 'reset',
            'code_hash' => Hash::make($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(5),
        ]);

        return $this->success(['challenge_id' => $id, 'expires_in' => 300, 'resend_after' => 60], 'Code sent. Check your inbox and spam folder.');
    }

    public function reset(Request $request)
    {
        $data = $request->validate([
            'challenge_id' => 'required|uuid', 'code' => ['required', 'string', 'regex:/^\d{6}$/'], 'password' => 'required|string|min:8|max:200|confirmed',
        ]);

        return DB::transaction(function () use ($request, $data) {
            $challenge = DB::table('otp_challenges')->where('id', $data['challenge_id'])->where('purpose', 'reset')->lockForUpdate()->first();
            if (! $challenge || now()->gte($challenge->expires_at) || $challenge->attempts >= 5) {
                return $this->error('This code has expired. Ask for a new one.', null, 422);
            }
            DB::table('otp_challenges')->where('id', $challenge->id)->increment('attempts');
            if (! Hash::check($data['code'], $challenge->code_hash)) {
                return $this->error('That code is not right. After 5 wrong tries, ask for a new one.', null, 422);
            }
            DB::table('otp_challenges')->where('id', $challenge->id)->delete();
            $user = User::where('email', $challenge->identifier)->first();
            if (! $user || ! $user->isActive()) {
                return $this->error('This account is unavailable. Please contact support.', null, 403);
            }
            $user->tokens()->delete(); // whoever knew the old password is signed out
            $user->forceFill(['password' => Hash::make($data['password']), 'has_password' => true, 'email_verified_at' => now()])->save();

            return $this->success([
                'user' => new UserResource($user), 'token' => $user->createToken(AuthController::deviceName($request))->plainTextToken,
            ], 'Password changed');
        });
    }
}
