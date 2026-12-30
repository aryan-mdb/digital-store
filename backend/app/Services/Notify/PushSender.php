<?php

namespace App\Services\Notify;

use App\Models\PushSubscription;
use App\Models\Setting;
use GuzzleHttp\Client;
use Illuminate\Support\Facades\DB;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\VAPID;
use Minishlink\WebPush\WebPush;

/** Notifications on phones and computers, also while the site is closed. */
class PushSender
{
    /** The push services of Chrome/Edge/Android, Firefox, Windows and Apple. The server posts to nothing else. */
    public const ENDPOINT = '~^https://(fcm\.googleapis\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com|([\w-]+\.)*push\.apple\.com)/~';

    /** The site's own key pair, made once and kept in the database. */
    public function keys(): array
    {
        $public = Setting::get('push_public_key');
        $private = Setting::secret('push_private_key');
        if (! $public || ! $private) {
            return DB::transaction(function () {
                $keys = VAPID::createVapidKeys();
                Setting::set('push_public_key', $keys['publicKey']);
                Setting::setSecret('push_private_key', $keys['privateKey']);
                PushSubscription::query()->delete(); // they belong to the old key

                return $keys;
            });
        }

        return ['publicKey' => $public, 'privateKey' => $private];
    }

    /**
     * @param  iterable<PushSubscription>  $devices
     * @param  array{title: string, body?: ?string, link?: ?string, tag?: ?string}  $message
     */
    public function send(iterable $devices, array $message, string $urgency = 'normal'): int
    {
        $push = null;
        $payload = json_encode($message, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        foreach ($devices as $d) {
            $push ??= $this->client($urgency);
            $push->queueNotification(new Subscription($d->endpoint, $d->p256dh, $d->auth, 'aes128gcm'), $payload);
        }
        $sent = 0;
        foreach ($push?->flush() ?? [] as $report) {
            $report->isSuccess() && $sent++;
            if ($report->isSubscriptionExpired()) { // the person switched them off or removed the app
                PushSubscription::where('endpoint_hash', hash('sha256', $report->getEndpoint()))->delete();
            }
        }

        return $sent;
    }

    protected function client(string $urgency): WebPush
    {
        return new WebPush(['VAPID' => ['subject' => Emailer::site('/contact'), ...$this->keys()]], ['TTL' => 86400, 'urgency' => $urgency], new Client(['timeout' => 10, 'connect_timeout' => 5]));
    }
}
