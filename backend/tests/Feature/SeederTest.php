<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The live server seeds at every start, so a seeder that fails stops the whole site. */
class SeederTest extends TestCase
{
    use RefreshDatabase;

    private const ACCOUNTS = ['ADMIN' => 'admin@seed.test', 'DEMO_USER' => 'student@seed.test', 'DEMO_TEACHER' => 'teacher@seed.test'];

    protected function setUp(): void
    {
        foreach (self::ACCOUNTS as $name => $email) {
            $_ENV["{$name}_EMAIL"] = $_SERVER["{$name}_EMAIL"] = $email;
            $_ENV["{$name}_PASSWORD"] = $_SERVER["{$name}_PASSWORD"] = 'Seed-test-1';
        }
        parent::setUp();
    }

    protected function tearDown(): void
    {
        foreach (self::ACCOUNTS as $name => $email) {
            unset($_ENV["{$name}_EMAIL"], $_SERVER["{$name}_EMAIL"], $_ENV["{$name}_PASSWORD"], $_SERVER["{$name}_PASSWORD"]);
        }
        parent::tearDown();
    }

    public function test_the_server_can_start_again_after_an_admin_deleted_the_demo_accounts(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->assertSame(3, User::whereIn('email', self::ACCOUNTS)->count());
        User::whereIn('email', self::ACCOUNTS)->get()->each->delete();

        $this->seed(DatabaseSeeder::class);
        $this->assertSame(0, User::whereIn('email', self::ACCOUNTS)->count(), 'A deleted account stays deleted.');
    }
}
