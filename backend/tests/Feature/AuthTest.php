<?php

namespace Tests\Feature;

use App\Models\User;
use Firebase\JWT\JWT;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    private static ?array $key = null;

    /** @return array{private: string, jwk: array} a throwaway RSA key standing in for Google's */
    private function rsa(): array
    {
        return self::$key ??= (function () {
            $config = tempnam(sys_get_temp_dir(), 'ssl');
            file_put_contents($config, "[req]\ndistinguished_name = dn\n[dn]\n");
            $options = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA, 'config' => $config];
            $key = openssl_pkey_new($options);
            openssl_pkey_export($key, $private, null, $options);
            $rsa = openssl_pkey_get_details($key)['rsa'];
            unlink($config);

            return ['private' => $private, 'jwk' => ['kty' => 'RSA', 'alg' => 'RS256', 'use' => 'sig', 'kid' => 'k1', 'n' => JWT::urlsafeB64Encode($rsa['n']), 'e' => JWT::urlsafeB64Encode($rsa['e'])]];
        })();
    }

    private function google(array $claims = [], array $extra = [])
    {
        config(['services.google.client_id' => 'client-1']);
        Http::fake(['www.googleapis.com/*' => Http::response(['keys' => [$this->rsa()['jwk']]])]);
        $token = JWT::encode([...['iss' => 'https://accounts.google.com', 'aud' => 'client-1', 'sub' => 'g-1', 'email' => 'Asha@gmail.com', 'email_verified' => true, 'name' => 'Asha', 'iat' => time(), 'exp' => time() + 3600], ...$claims], $this->rsa()['private'], 'RS256', 'k1');

        return $this->postJson('/api/auth/google', ['credential' => $token, ...$extra]);
    }

    private function resetCode(array $overrides = []): string
    {
        $id = (string) Str::uuid();
        DB::table('otp_challenges')->insert([...['id' => $id, 'channel' => 'email', 'identifier' => 'asha@example.com', 'purpose' => 'reset', 'code_hash' => Hash::make('123456'), 'attempts' => 0, 'expires_at' => now()->addMinutes(5)], ...$overrides]);

        return $id;
    }

    private function reset(string $id, string $code = '123456')
    {
        return $this->postJson('/api/password/reset', ['challenge_id' => $id, 'code' => $code, 'password' => 'new-pass-9', 'password_confirmation' => 'new-pass-9']);
    }

    public function test_sign_up_then_log_in_with_email_and_password(): void
    {
        $form = ['name' => 'Asha', 'email' => ' Asha@Example.com', 'password' => 'secret-pass-1', 'password_confirmation' => 'secret-pass-1'];
        $this->postJson('/api/register', $form)->assertStatus(201)->assertJsonPath('data.user.email', 'asha@example.com')->assertJsonPath('data.user.has_password', true)->assertJsonStructure(['data' => ['token']]);
        $this->postJson('/api/register', $form)->assertStatus(422);
        $this->postJson('/api/login', ['email' => 'ASHA@example.com', 'password' => 'secret-pass-1'])->assertOk()->assertJsonStructure(['data' => ['token']]);
        $this->postJson('/api/login', ['email' => 'asha@example.com', 'password' => 'wrong'])->assertStatus(422);
        $this->postJson('/api/register', [...$form, 'email' => '9876543210'])->assertStatus(422);
        User::first()->update(['status' => User::STATUS_BLOCKED]);
        $this->postJson('/api/login', ['email' => 'asha@example.com', 'password' => 'secret-pass-1'])->assertStatus(403);
    }

    public function test_mobile_and_code_sign_in_are_gone(): void
    {
        $this->postJson('/api/otp/send')->assertStatus(404);
        $this->postJson('/api/otp/verify')->assertStatus(404);
    }

    public function test_google_creates_an_account_once_and_can_add_a_password(): void
    {
        $id = $this->google()->assertOk()->assertJsonPath('data.user.email', 'asha@gmail.com')->assertJsonPath('data.user.has_password', false)->json('data.user.id');
        $token = $this->google(['email' => 'renamed@gmail.com'])->assertOk()->assertJsonPath('data.user.id', $id)->json('data.token');
        $this->assertDatabaseCount('users', 1);
        $this->postJson('/api/login', ['email' => 'asha@gmail.com', 'password' => 'anything-1'])->assertStatus(422)->assertJsonPath('errors.email.0', 'This account uses Google. Choose “Sign in with Google”.');
        $this->withToken($token)->putJson('/api/change-password', ['password' => 'chosen-pass-1', 'password_confirmation' => 'chosen-pass-1'])->assertOk();
        $this->postJson('/api/login', ['email' => 'asha@gmail.com', 'password' => 'chosen-pass-1'])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/change-password', ['password' => 'another-1', 'password_confirmation' => 'another-1'])->assertStatus(422); // now needs the current one
        User::first()->update(['status' => User::STATUS_BLOCKED]);
        $this->google()->assertStatus(403);
    }

    public function test_google_rejects_tokens_that_are_not_for_us(): void
    {
        foreach ([['aud' => 'other-app'], ['iss' => 'https://evil.example'], ['exp' => time() - 600], ['email_verified' => false]] as $claims) {
            $this->google($claims)->assertStatus(422);
        }
        $this->postJson('/api/auth/google', ['credential' => 'not.a.token'])->assertStatus(422);
        $forged = JWT::encode(['iss' => 'https://accounts.google.com', 'aud' => 'client-1', 'sub' => 'x', 'email' => 'x@gmail.com', 'email_verified' => true, 'exp' => time() + 600], str_repeat('k', 64), 'HS256', 'k1');
        $this->postJson('/api/auth/google', ['credential' => $forged])->assertStatus(422);
        $this->assertDatabaseCount('users', 0);
        config(['services.google.client_id' => null]);
        $this->postJson('/api/auth/google', ['credential' => 'x'])->assertStatus(503);
        $this->getJson('/api/site-settings')->assertJsonPath('data.google_client_id', null);
    }

    public function test_google_joins_an_existing_account_only_with_its_password_or_by_replacing_it(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'asha@gmail.com', 'password' => 'squatter-pass']);
        $user->createToken('old device');
        $this->google()->assertStatus(409);
        $this->google([], ['password' => 'wrong-guess'])->assertStatus(422);
        $this->assertNull($user->fresh()->google_id);
        $this->google([], ['replace_password' => true])->assertOk()->assertJsonPath('data.user.id', $user->id);
        $this->assertDatabaseCount('personal_access_tokens', 1); // the old device is signed out
        $this->postJson('/api/login', ['email' => 'asha@gmail.com', 'password' => 'squatter-pass'])->assertStatus(422);
        $this->google(['sub' => 'g-2'])->assertStatus(422);

        $second = User::factory()->unverified()->create(['email' => 'ravi@gmail.com', 'password' => 'ravi-pass-1']);
        $this->google(['sub' => 'g-3', 'email' => 'ravi@gmail.com'], ['password' => 'ravi-pass-1'])->assertOk();
        $this->assertTrue(Hash::check('ravi-pass-1', $second->fresh()->password));

        User::factory()->create(['email' => 'meera@yahoo.com']); // Google does not run this mailbox
        $this->google(['sub' => 'g-4', 'email' => 'meera@yahoo.com'])->assertStatus(422);
    }

    public function test_reset_code_sets_a_new_password_once(): void
    {
        $user = User::factory()->create(['email' => 'asha@example.com']);
        $user->createToken('old device');
        $id = $this->resetCode();
        $this->reset($id, '999999')->assertStatus(422);
        $this->reset($id)->assertOk()->assertJsonStructure(['data' => ['token']]);
        $this->reset($id)->assertStatus(422);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->postJson('/api/login', ['email' => 'asha@example.com', 'password' => 'new-pass-9'])->assertOk();
        foreach ([['expires_at' => now()->subSecond()], ['attempts' => 5], ['purpose' => 'login']] as $state) {
            $this->reset($this->resetCode($state))->assertStatus(422);
        }
        $user->update(['status' => User::STATUS_BLOCKED]);
        $this->reset($this->resetCode())->assertStatus(403);
    }

    public function test_reset_email_is_limited_and_needs_a_mail_provider(): void
    {
        Mail::fake();
        User::factory()->create(['email' => 'asha@example.com']);
        $this->postJson('/api/password/code', ['email' => 'nobody@example.com'])->assertStatus(422);
        $this->postJson('/api/password/code', ['email' => 'Asha@example.com'])->assertOk()->assertJsonMissing(['test_code']);
        $this->postJson('/api/password/code', ['email' => 'asha@example.com'])->assertStatus(429)->assertHeader('Retry-After');
        $this->app['env'] = 'production';
        config(['mail.default' => 'log']);
        $this->postJson('/api/password/code', ['email' => 'asha@example.com'])->assertStatus(503);
    }

    public function test_login_limit_is_per_email_and_does_not_block_others_on_the_same_network(): void
    {
        User::factory()->create(['email' => 'ravi@example.com', 'password' => 'ravi-pass-1']);
        for ($i = 0; $i < 6; $i++) {
            $this->postJson('/api/login', ['email' => 'asha@example.com', 'password' => 'guess'])->assertStatus(422);
        }
        $this->postJson('/api/login', ['email' => 'Asha@example.com', 'password' => 'guess'])->assertStatus(429);
        $this->postJson('/api/login', ['email' => 'ravi@example.com', 'password' => 'ravi-pass-1'])->assertOk();
        $this->postJson('/api/register', ['name' => 'Meera', 'email' => 'meera@example.com', 'password' => 'meera-pass-1', 'password_confirmation' => 'meera-pass-1'])->assertStatus(201);
    }
}
