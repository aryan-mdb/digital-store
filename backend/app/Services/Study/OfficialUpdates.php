<?php

namespace App\Services\Study;

use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;

/**
 * Lists new notices, syllabuses and answer keys from exam board websites.
 * Only titles and links are kept: the boards ask for permission before their files are republished.
 */
class OfficialUpdates
{
    private const BOARDS = ['PSSSB' => 'https://sssb.punjab.gov.in/'];

    private const EVERY_HOURS = 6;

    /** Checks each board at most once every few hours. Problems are recorded, never thrown. */
    public function refresh(bool $force = false): void
    {
        foreach (self::BOARDS as $board => $home) {
            if (! Cache::add("official_updates:{$board}", 1, $force ? now()->addMinute() : now()->addHours(self::EVERY_HOURS)) && ! $force) {
                continue;
            }
            try {
                $page = $this->download($home);
                $links = $this->links($page, $home);
                if (! $links) {
                    throw new \RuntimeException('No notices found on the page.');
                }
                DB::table('official_updates')->insertOrIgnore(array_map(fn ($l) => [...$l, 'board' => $board, 'url_hash' => hash('sha256', $l['url']), 'found_at' => now()], $links));
                Setting::set("official_updates_ok_{$board}", now()->toIso8601String());
            } catch (\Throwable $e) {
                report($e);
                Cache::put("official_updates:{$board}", 1, now()->addMinutes(15)); // try again sooner
            }
        }
    }

    /**
     * PSSSB's server lacks secure renegotiation, which OpenSSL 3 refuses. A separate curl process
     * allows it for this public page alone, so payments and sign-in keep the strict setting.
     */
    private function download(string $url): string
    {
        return Process::timeout(25)->env(['OPENSSL_CONF' => resource_path('openssl/legacy-server.cnf')])
            ->run(['curl', '-sSfL', '--proto', '=https', '--proto-redir', '=https', '--connect-timeout', '8', '--max-time', '20', '--max-filesize', '5000000', '-A', 'Mozilla/5.0 (compatible; StudyHub)', $url])
            ->throw()->output();
    }

    /** @return list<array{title: string, url: string}> oldest first, so ids follow the order of the page */
    public function links(string $page, string $home): array
    {
        $found = [];
        $dom = new \DOMDocument();
        @$dom->loadHTML('<?xml encoding="utf-8">'.$page, LIBXML_NONET);
        foreach ($dom->getElementsByTagName('a') as $a) {
            $title = Str::squish($a->textContent);
            $url = str_replace(' ', '%20', trim($a->getAttribute('href')));
            $sameSite = parse_url($url, PHP_URL_HOST) === parse_url($home, PHP_URL_HOST) && parse_url($url, PHP_URL_SCHEME) === 'https';
            if ($sameSite && Str::length($title) > 15 && preg_match('/\.pdf$/i', $url)) {
                $found[$url] ??= ['title' => Str::limit($title, 490), 'url' => $url];
            }
        }

        return array_reverse(array_values($found));
    }

    public function latest(int $limit = 15): array
    {
        return [
            'items' => DB::table('official_updates')->orderByDesc('id')->limit($limit)->get(['id', 'board', 'title', 'url', 'found_at'])
                ->map(fn ($u) => [...(array) $u, 'found_at' => Carbon::parse($u->found_at, 'UTC')->toIso8601String()]), // with its time zone, or browsers read it as local time
            'boards' => collect(self::BOARDS)->map(fn ($home, $name) => ['name' => $name, 'url' => $home, 'checked_at' => Setting::get("official_updates_ok_{$name}")])->values(),
        ];
    }
}
