<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Coupon;
use App\Models\Exam;
use App\Models\Setting;
use App\Models\User;
use App\Services\Study\NcertBooks;
use Database\Seeders\StudyHubSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ClassroomTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Http::preventStrayRequests();
    }

    public function test_every_class_has_books_and_codes_are_unique(): void
    {
        $this->assertSame(range(1, 12), array_column($this->getJson('/api/classes')->assertOk()->json('data'), 'class'));
        $books = app(NcertBooks::class)->all();
        $this->assertSame($books->count(), $books->pluck('code')->unique()->count());
        $this->assertEmpty($books->reject(fn ($b) => preg_match('/^[a-z0-9]+$/', $b['code']) && $b['chapters'] > 0 && $b['title'] !== ''));
        $this->getJson('/api/classes/10')->assertOk()->assertJsonFragment(['code' => 'jesc1', 'title' => 'Science']);
        $this->getJson('/api/classes/13')->assertNotFound();
    }

    public function test_chapter_is_fetched_once_and_only_for_listed_books(): void
    {
        Http::fake(['ncert.nic.in/textbook/pdf/jesc101.pdf' => Http::response('%PDF-1.4 chapter one'), 'ncert.nic.in/textbook/pdf/jesc102.pdf' => Http::response('<html>not found</html>'), 'ncert.nic.in/textbook/pdf/jesc103.pdf' => Http::response('', 500)]);
        $first = $this->get('/api/books/jesc1/1')->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString('chapter one', file_get_contents($first->baseResponse->getFile()->getPathname()));
        $this->get('/api/books/jesc1/1')->assertOk();
        Http::assertSentCount(1);
        $this->getJson('/api/books/jesc1/2')->assertStatus(502);
        $this->getJson('/api/books/jesc1/3')->assertStatus(502);
        $this->getJson('/api/books/jesc1/99')->assertNotFound();
        $this->getJson('/api/books/unknown1/1')->assertNotFound();
        $this->assertCount(1, array_filter(Storage::disk('local')->files('ncert'), fn ($f) => str_ends_with($f, '.pdf')));
    }

    public function test_a_dropped_download_is_tried_again(): void
    {
        $calls = 0;
        Http::fake(function () use (&$calls) {
            return ++$calls < 3 ? throw new \Illuminate\Http\Client\ConnectionException('transfer closed') : Http::response('%PDF-1.4 whole');
        });
        $this->get('/api/books/jesc1/1')->assertOk();
        $this->assertSame(3, $calls);
    }

    public function test_only_running_public_coupons_are_advertised(): void
    {
        $base = ['type' => 'percent', 'value' => 10, 'min_amount' => 0, 'per_user_limit' => 1, 'is_active' => true, 'show_on_site' => true];
        foreach (['OPEN' => [], 'PRIVATE' => ['show_on_site' => false], 'OFF' => ['is_active' => false], 'OVER' => ['expires_at' => now()->subDay()], 'LATER' => ['starts_at' => now()->addDay()]] as $code => $more) {
            Coupon::create([...$base, 'code' => $code, ...$more]);
        }
        $this->assertSame(['OPEN'], array_column($this->getJson('/api/offers')->assertOk()->json('data'), 'code'));
    }

    public function test_class_ten_tests_and_discount_sort(): void
    {
        User::factory()->create(['role' => 'admin']);
        $this->seed(StudyHubSeeder::class);
        $this->seed(StudyHubSeeder::class);
        $category = Category::where('slug', 'class-10')->first();
        $this->assertSame([10, 10], Exam::where('category_id', $category->id)->withCount('questions')->pluck('questions_count')->all());
        $this->getJson('/api/classes/10')->assertJsonPath('data.category.id', $category->id);
        $this->assertSame('WELCOME20', $this->getJson('/api/offers')->json('data.0.code'));
        $cuts = collect($this->getJson('/api/products?sort=discount&per_page=50')->assertOk()->json('data.data'))->map(fn ($p) => $p['original_price'] > $p['price'] && $p['price'] > 0 ? round(1 - $p['price'] / $p['original_price'], 4) : 0);
        $this->assertSame($cuts->sortDesc()->values()->all(), $cuts->values()->all());
    }
}
