<?php

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\Order;
use App\Models\Product;
use App\Models\Role;
use App\Models\User;
use App\Services\Wallet\WalletService;
use Database\Seeders\StudyHubSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use setasign\Fpdi\Fpdi;
use setasign\Fpdi\PdfParser\StreamReader;
use Tests\TestCase;

class StudyShopTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $student;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->student = User::factory()->create(['role' => 'basic_user']);
        $this->seed(StudyHubSeeder::class);
        config(['services.razorpay' => ['key_id' => 'rzp_test_key', 'key_secret' => 'secret123', 'webhook_secret' => 'hook']]);
    }

    private function product(string $slug): Product
    {
        return Product::where('slug', $slug)->firstOrFail();
    }

    private function buy(User $user, string ...$slugs): Order
    {
        Http::fake(['*/orders' => Http::response(['id' => 'order_'.uniqid()])]);
        $id = $this->actingAs($user)->postJson('/api/orders', ['product_ids' => array_map(fn ($s) => $this->product($s)->id, $slugs), 'payment_method' => 'razorpay'])->assertStatus(201)->json('data.id');
        $rzp = $this->postJson("/api/payments/razorpay/{$id}")->assertOk()->json('data.razorpay_order_id');
        $this->postJson("/api/payments/razorpay/{$id}/verify", ['razorpay_order_id' => $rzp, 'razorpay_payment_id' => 'pay_1', 'razorpay_signature' => hash_hmac('sha256', "{$rzp}|pay_1", 'secret123')])->assertOk();

        return Order::findOrFail($id);
    }

    private function pages(string $pdf): int
    {
        return (new Fpdi)->setSourceFile(StreamReader::createByString($pdf));
    }

    public function test_cart_checkout_with_coupon_charges_the_discounted_total(): void
    {
        $ids = [$this->product('ssc-quant-quick-notes')->id, $this->product('punjab-gk-notes')->id];
        foreach ($ids as $id) {
            $this->actingAs($this->student)->postJson('/api/cart', ['product_id' => $id])->assertOk();
        }
        $this->getJson('/api/cart')->assertJsonPath('data.subtotal', 248)->assertJsonCount(2, 'data.items');
        $this->postJson('/api/coupons/quote', ['code' => 'welcome20', 'product_ids' => $ids])->assertOk()->assertJsonPath('data.discount', 49.6);

        Http::fake(['*/orders' => Http::response(['id' => 'order_1'])]);
        $order = $this->postJson('/api/orders', ['product_ids' => $ids, 'payment_method' => 'razorpay', 'coupon_code' => 'WELCOME20'])->assertStatus(201)->json('data');
        $this->assertSame(198.4, $order['total_amount']);
        $this->postJson("/api/payments/razorpay/{$order['id']}")->assertOk()->assertJsonPath('data.amount', 19840);
        $this->getJson('/api/library')->assertJsonCount(0, 'data');

        $this->postJson("/api/payments/razorpay/{$order['id']}/verify", ['razorpay_order_id' => 'order_1', 'razorpay_payment_id' => 'pay_1', 'razorpay_signature' => 'forged'])->assertStatus(400);
        $this->getJson('/api/library')->assertJsonCount(0, 'data');

        $this->postJson("/api/payments/razorpay/{$order['id']}/verify", ['razorpay_order_id' => 'order_1', 'razorpay_payment_id' => 'pay_1', 'razorpay_signature' => hash_hmac('sha256', 'order_1|pay_1', 'secret123')])->assertOk();
        $this->getJson('/api/library')->assertJsonCount(2, 'data');
        $this->getJson('/api/cart')->assertJsonCount(0, 'data.items');
        $this->postJson('/api/coupons/quote', ['code' => 'WELCOME20', 'product_ids' => [$this->product('neet-cell-genetics')->id]])->assertStatus(422);
    }

    public function test_duplicate_webhooks_are_processed_once(): void
    {
        Http::fake(['*/orders' => Http::response(['id' => 'order_9'])]);
        $id = $this->actingAs($this->student)->postJson('/api/orders', ['product_id' => $this->product('punjab-gk-notes')->id, 'payment_method' => 'razorpay'])->json('data.id');
        $this->postJson("/api/payments/razorpay/{$id}");
        $body = json_encode(['event' => 'payment.captured', 'payload' => ['payment' => ['entity' => ['id' => 'pay_9', 'order_id' => 'order_9']]]]);
        $send = fn (string $sig) => $this->call('POST', '/api/payments/razorpay/webhook', [], [], [], ['HTTP_X-Razorpay-Signature' => $sig, 'HTTP_X-Razorpay-Event-Id' => 'evt_1', 'CONTENT_TYPE' => 'application/json'], $body);

        $send('bad')->assertStatus(401);
        $this->assertFalse(Order::find($id)->isPaid());
        $send(hash_hmac('sha256', $body, 'hook'))->assertOk()->assertJsonPath('message', 'Webhook received');
        $send(hash_hmac('sha256', $body, 'hook'))->assertOk()->assertJsonPath('message', 'Already processed');
        $this->assertTrue(Order::find($id)->isPaid());
        $this->assertDatabaseCount('payment_events', 1);
        $this->assertDatabaseCount('user_notifications', 1);
    }

    public function test_razorpay_needs_at_least_one_rupee(): void
    {
        $product = $this->product('punjab-gk-notes');
        $product->update(['price' => 0.5]);
        $this->actingAs($this->student)->postJson('/api/orders', ['product_id' => $product->id, 'payment_method' => 'razorpay'])->assertStatus(422);
        $this->assertSame(0, Order::count());
        $product->update(['price' => 1]);
        $this->postJson('/api/orders', ['product_id' => $product->id, 'payment_method' => 'razorpay'])->assertStatus(201);
    }

    public function test_reconcile_completes_an_order_razorpay_says_is_captured(): void
    {
        Http::fake(['*/orders' => Http::response(['id' => 'order_7']), '*/orders/order_7/payments' => Http::response(['items' => [['id' => 'pay_7', 'status' => 'captured']]])]);
        $id = $this->actingAs($this->student)->postJson('/api/orders', ['product_id' => $this->product('punjab-gk-notes')->id, 'payment_method' => 'razorpay'])->json('data.id');
        $this->postJson("/api/payments/razorpay/{$id}");
        $this->postJson("/api/payments/razorpay/{$id}/reconcile")->assertOk()->assertJsonPath('data.payment_status', 'paid');
        $this->actingAs(User::factory()->create())->postJson("/api/payments/razorpay/{$id}/reconcile")->assertStatus(403);
    }

    public function test_gateway_outage_gives_a_plain_message_and_unconfigured_gateways_are_hidden(): void
    {
        Http::fake(fn () => throw new \Illuminate\Http\Client\ConnectionException('cURL error 60: internal detail'));
        $id = $this->actingAs($this->student)->postJson('/api/orders', ['product_ids' => [$this->product('punjab-gk-notes')->id], 'payment_method' => 'razorpay'])->assertStatus(201)->json('data.id');
        $this->postJson("/api/payments/razorpay/{$id}")->assertStatus(502)->assertJsonPath('message', 'Razorpay cannot be reached right now. Please try again in a few minutes.');
        Order::findOrFail($id)->update(['razorpay_order_id' => 'order_x']);
        $this->postJson("/api/payments/razorpay/{$id}/reconcile")->assertStatus(502);

        config(['services.razorpay' => [], 'crypto.now_payments.api_key' => null]);
        $this->getJson('/api/site-settings')->assertJsonPath('data.payment_methods.razorpay', false)->assertJsonPath('data.payment_methods.crypto', false);
    }

    public function test_only_buyers_can_open_a_file_and_it_is_watermarked(): void
    {
        $product = $this->product('indian-polity-revision'); // read-online only
        $url = "/api/library/{$product->id}/file?inline=1";
        $this->getJson($url)->assertStatus(401);
        $this->actingAs($this->student)->getJson($url)->assertStatus(403);

        $order = $this->buy($this->student, 'indian-polity-revision');
        $res = $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertSame($this->pages(Storage::disk('local')->get($product->product_file)), $this->pages($res->getContent()));
        $this->assertGreaterThan(10, $this->pages($res->getContent())); // the full three-language notes
        $this->assertNotSame(Storage::disk('local')->get($product->product_file), $res->getContent());
        $this->assertStringContainsString('no-store', $res->headers->get('Cache-Control'));
        $this->getJson("/api/library/{$product->id}/file")->assertStatus(403);
        $this->actingAs(User::factory()->create())->getJson($url)->assertStatus(403);
        $this->getJson("/api/downloads/{$order->items->first()->id}")->assertStatus(403);
    }

    public function test_preview_serves_only_the_first_pages(): void
    {
        $res = $this->get('/api/products/'.$this->product('indian-polity-revision')->id.'/preview')->assertOk();
        $this->assertSame(2, $this->pages($res->getContent()));
        $this->getJson('/api/products/'.$this->product('english-error-spotting')->id.'/preview')->assertStatus(404);
    }

    public function test_bundle_unlocks_its_products_and_expiry_and_refund_remove_access(): void
    {
        $quant = $this->product('ssc-quant-quick-notes');
        $order = $this->buy($this->student, 'ssc-complete-pack');
        $this->getJson('/api/library')->assertJsonCount(4, 'data');
        $this->getJson("/api/library/{$quant->id}")->assertOk();

        $order->items()->update(['access_expires_at' => now()->subMinute()]);
        $this->getJson("/api/library/{$quant->id}")->assertStatus(403);
        $order->items()->update(['access_expires_at' => null]);
        $this->getJson("/api/library/{$quant->id}")->assertOk();

        Http::fake(['*/refund' => Http::response(['id' => 'rfnd_1'])]);
        $this->postJson("/api/admin/orders/{$order->id}/refund", ['reason' => 'x'])->assertStatus(403);
        $this->actingAs($this->admin)->postJson("/api/admin/orders/{$order->id}/refund", ['reason' => 'Bought twice'])->assertOk();
        $this->postJson("/api/admin/orders/{$order->id}/refund", ['reason' => 'Again'])->assertStatus(422);
        $this->actingAs($this->student)->getJson("/api/library/{$quant->id}")->assertStatus(403);
        $this->assertDatabaseHas('audit_logs', ['action' => 'order.refunded']);
    }

    public function test_access_days_start_when_the_order_is_paid(): void
    {
        $order = $this->buy($this->student, 'ssc-mock-series');
        $this->assertEqualsWithDelta(365, now()->diffInDays($order->items->first()->access_expires_at), 0.1);
    }

    public function test_free_resource_is_added_without_any_payment_method(): void
    {
        config(['services.razorpay' => ['key_id' => null, 'key_secret' => null, 'webhook_secret' => null]]);
        $this->actingAs($this->student)->postJson('/api/orders', ['product_id' => $this->product('english-error-spotting')->id, 'payment_method' => 'razorpay'])
            ->assertStatus(201)->assertJsonPath('data.payment_status', 'paid')->assertJsonPath('data.payment_method', 'free');
        $this->getJson('/api/library')->assertJsonCount(1, 'data');
        // A paid product still needs a working method.
        $this->postJson('/api/orders', ['product_id' => $this->product('punjab-gk-notes')->id, 'payment_method' => 'razorpay'])->assertStatus(422);
    }

    public function test_wallet_part_of_an_order_is_refunded_to_the_wallet(): void
    {
        app(WalletService::class)->credit($this->student, 500, 'admin_adjustment', null, 'Test');
        $id = $this->actingAs($this->student)->postJson('/api/orders', ['product_id' => $this->product('punjab-gk-notes')->id, 'use_wallet' => true, 'payment_method' => 'razorpay'])
            ->assertStatus(201)->assertJsonPath('data.payment_method', 'wallet')->json('data.id');
        $this->actingAs($this->admin)->postJson("/api/admin/orders/{$id}/refund", ['reason' => 'Test'])->assertOk();
        $this->assertSame(500.0, (float) $this->student->wallet->fresh()->balance);
    }

    public function test_coupon_limits(): void
    {
        $id = $this->product('punjab-gk-notes')->id;
        $quote = fn ($code) => $this->actingAs($this->student)->postJson('/api/coupons/quote', ['code' => $code, 'product_ids' => [$id]]);
        Coupon::create(['code' => 'OLD', 'type' => 'fixed', 'value' => 10, 'expires_at' => now()->subDay()]);
        Coupon::create(['code' => 'BIG', 'type' => 'fixed', 'value' => 10, 'min_amount' => 500]);
        Coupon::create(['code' => 'HUGE', 'type' => 'fixed', 'value' => 5000]);
        $quote('OLD')->assertStatus(422);
        $quote('BIG')->assertStatus(422);
        $quote('NOPE')->assertStatus(422);
        $quote('HUGE')->assertOk()->assertJsonPath('data.total', 0);
    }

    public function test_reviews_need_a_purchase_and_deleted_products_need_no_buyers(): void
    {
        $product = $this->product('punjab-gk-notes');
        $this->actingAs($this->student)->postJson("/api/products/{$product->id}/reviews", ['rating' => 5])->assertStatus(403);
        $this->buy($this->student, 'punjab-gk-notes');
        $this->postJson("/api/products/{$product->id}/reviews", ['rating' => 4, 'body' => 'Clear'])->assertOk();
        $this->getJson("/api/products/{$product->id}/reviews")->assertJsonPath('data.data.0.rating', 4)->assertJsonMissingPath('data.data.0.user.email');
        $this->actingAs($this->admin)->deleteJson("/api/admin/products/{$product->id}")->assertStatus(409);
    }

    public function test_teacher_manages_only_their_own_products(): void
    {
        $teacher = User::factory()->create();
        $payload = ['category_id' => $this->product('punjab-gk-notes')->category_id, 'name' => 'My notes', 'price' => 50, 'type' => 'pdf_notes', 'product_file' => UploadedFile::fake()->createWithContent('n.pdf', Storage::disk('local')->get('products/studyhub/punjab-gk-notes.pdf'))];
        $this->actingAs($teacher)->postJson('/api/admin/products', $payload)->assertStatus(403);

        $teacher->staffRoles()->attach(Role::where('name', 'teacher')->value('id'));
        $teacher = $teacher->fresh();
        $id = $this->actingAs($teacher)->postJson('/api/admin/products', $payload)->assertStatus(201)->json('data.id');
        $this->putJson("/api/admin/products/{$id}", ['name' => 'Renamed'])->assertOk();
        $this->putJson('/api/admin/products/'.$this->product('punjab-gk-notes')->id, ['price' => 1])->assertStatus(403);
        $this->getJson('/api/admin/users')->assertStatus(403);
        $this->getJson('/api/admin/coupons')->assertStatus(403);
        $this->getJson('/api/products?manage=1')->assertJsonPath('data.total', 1);

        // The database copy restores a file after the disk is wiped.
        $path = Product::find($id)->product_file;
        Storage::disk('local')->delete($path);
        $this->get("/api/library/{$id}/file?inline=1")->assertOk();
        $this->postJson('/api/admin/products', [...$payload, 'product_file' => UploadedFile::fake()->create('evil.php', 2, 'text/x-php')])->assertStatus(422);
    }

    public function test_drafts_are_hidden_and_filters_work(): void
    {
        $this->product('punjab-gk-notes')->update(['status' => 'inactive']);
        $this->getJson('/api/products/punjab-gk-notes')->assertStatus(404);
        $this->getJson('/api/products?search=PUNJAB')->assertJsonPath('data.total', 0);
        $this->getJson('/api/products?free=1')->assertJsonPath('data.total', 1);
        $this->getJson('/api/products?type=test_series')->assertJsonPath('data.data.0.slug', 'ssc-mock-series');
        $this->getJson('/api/products?sort=popular')->assertOk();
        $this->getJson('/api/products?sort=rating')->assertOk();
    }

    public function test_blocked_users_lose_access(): void
    {
        $this->actingAs($this->student)->getJson('/api/study/dashboard')->assertOk();
        $this->student->update(['status' => 'blocked']);
        $this->getJson('/api/study/dashboard')->assertStatus(403);
    }

    public function test_admin_reports_and_seeder_is_repeatable(): void
    {
        $this->buy($this->student, 'punjab-gk-notes');
        $this->seed(StudyHubSeeder::class);
        $this->assertSame(9, Product::count());
        $this->actingAs($this->admin);
        $this->getJson('/api/admin/dashboard')->assertOk()->assertJsonPath('data.cards.total_revenue', 99);
        $this->getJson('/api/admin/revenue')->assertOk()->assertJsonPath('data.net', 99);
        $this->assertStringContainsString('Punjab GK', $this->get('/api/admin/revenue?export=csv')->assertOk()->streamedContent());
        foreach (['roles', 'coupons', 'audit-logs', 'contact-messages', 'sharing-signals', 'reports'] as $page) {
            $this->getJson("/api/admin/{$page}")->assertOk();
        }
    }

    public function test_the_free_launch_can_be_undone(): void
    {
        $launch = require database_path('migrations/2026_12_30_000003_free_launch.php');
        $before = Product::orderBy('id')->get(['id', 'price', 'original_price', 'short_description', 'description', 'language'])->toArray();
        Coupon::where('code', 'WELCOME20')->update(['show_on_site' => true]);

        $launch->up();
        $this->assertSame(0, Product::where('price', '>', 0)->count());
        $this->getJson('/api/offers')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/products?language=pa')->assertOk()->assertJsonFragment(['slug' => 'punjab-gk-notes']);
        $this->actingAs($this->student)->postJson('/api/orders', ['product_ids' => [$this->product('punjab-gk-notes')->id], 'payment_method' => 'razorpay'])->assertStatus(201);
        $this->get('/api/library/'.$this->product('punjab-gk-notes')->id.'/file')->assertOk()->assertHeader('Content-Type', 'application/pdf');

        $launch->down();
        $this->assertSame($before, Product::orderBy('id')->get(['id', 'price', 'original_price', 'short_description', 'description', 'language'])->toArray());
        $this->getJson('/api/offers')->assertJsonCount(1, 'data');
    }
}
