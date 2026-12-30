<?php

namespace App\Services\Notify;

use App\Models\Setting;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

/**
 * Sends email through Brevo when an admin has connected it, else through the server's own mailer.
 * Brevo is called over HTTPS because free Render servers may not open mail (SMTP) connections.
 */
class Emailer
{
    /** Brevo's free plan allows 300 a day. The rest is kept for password codes. */
    private const NOTICES_A_DAY = 250;

    public function connected(): bool
    {
        return Setting::secret('mail_key') && Setting::get('mail_from');
    }

    public function ready(): bool
    {
        return $this->connected() || ! (app()->isProduction() && in_array(config('mail.default'), ['log', 'array'], true));
    }

    /** Throws when the email could not be handed over. */
    public function send(string $to, string $subject, string $text, ?string $button = null, ?string $link = null, ?string $footer = null): void
    {
        $url = $link ? self::site($link) : null;
        $plain = $text.($url ? "\n\n{$url}" : '').($footer ? "\n\n{$footer}" : '');
        $this->mailer()->send(['html' => 'emails.notice', 'raw' => $plain], ['subject' => $subject, 'text' => $text, 'button' => $button, 'url' => $url, 'footer' => $footer], function ($m) use ($to, $subject) {
            $m->to($to)->subject($subject);
            if ($this->connected()) {
                $m->from(Setting::get('mail_from'), Setting::get('mail_name') ?: config('app.name'));
            }
        });
    }

    /** A notification email: false when today's share is used up. */
    public function notice(string $to, string $subject, string $text, ?string $button = null, ?string $link = null): bool
    {
        $key = 'notice-emails:'.now()->toDateString();
        Cache::add($key, 0, now()->addDays(2));
        if (Cache::increment($key) > self::NOTICES_A_DAY) {
            return false;
        }
        $this->send($to, $subject, $text, $button, $link, 'You can turn these emails off in your profile: '.self::site('/dashboard/profile'));

        return true;
    }

    public static function site(string $path): string
    {
        return rtrim(config('app.frontend_url'), '/').'/'.ltrim($path, '/');
    }

    private function mailer(): Mailer
    {
        return $this->connected() ? Mail::build(['transport' => 'brevo', 'key' => Setting::secret('mail_key')]) : Mail::mailer();
    }
}
