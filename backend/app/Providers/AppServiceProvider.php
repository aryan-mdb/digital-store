<?php

namespace App\Providers;

use App\Models\Comment;
use App\Models\Community;
use App\Models\CommunityPost;
use App\Models\Doubt;
use App\Models\DoubtAnswer;
use App\Models\Message;
use App\Models\Order;
use App\Models\ProductReview;
use App\Observers\OrderObserver;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Symfony\Component\HttpClient\HttpClient;
use Symfony\Component\Mailer\Bridge\Brevo\Transport\BrevoTransportFactory;
use Symfony\Component\Mailer\Transport\Dsn;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute($request->user() ? 240 : 90)->by($request->user()?->id ?: $request->ip());
        });

        // Counted per page and per email, so classmates on one Wi-Fi do not lock each other out.
        RateLimiter::for('auth', function (Request $request) {
            $page = $request->path();
            $email = is_string($request->input('email')) ? mb_strtolower(trim($request->input('email'))) : '';

            return [
                Limit::perMinute(60)->by("{$page}|{$request->ip()}"),
                ...($email !== '' ? [Limit::perMinute(6)->by("{$page}|{$email}|{$request->ip()}"), Limit::perMinute(20)->by("{$page}|{$email}")] : []),
            ];
        });

        // Short names in polymorphic columns. User keeps its class name because existing tokens use it.
        Relation::morphMap([
            'doubt' => Doubt::class, 'answer' => DoubtAnswer::class, 'post' => CommunityPost::class, 'comment' => Comment::class,
            'message' => Message::class, 'community' => Community::class, 'review' => ProductReview::class,
        ]);

        // Email over HTTPS with a key saved in the admin panel (App\Services\Notify\Emailer).
        Mail::extend('brevo', fn (array $config) => (new BrevoTransportFactory(client: HttpClient::create(['timeout' => 15])))->create(new Dsn('brevo+api', 'default', $config['key'])));

        Order::observe(OrderObserver::class);

        // Behind a hosting proxy PHP may see plain http; generated links
        // (e.g. /media image URLs) must still be https in production.
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }
    }
}
