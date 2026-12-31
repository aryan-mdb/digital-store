<?php

namespace App\Services\Study;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * NCERT textbooks for classes 1 to 12, read inside this site.
 *
 * NCERT allows its material to be reproduced free of charge if the source is named, but not framed.
 * So chapters are fetched from ncert.nic.in and shown with NCERT's name. They must never be sold.
 */
class NcertBooks
{
    public const SITE = 'https://ncert.nic.in/';

    private const MAX_BYTES = 75 * 1024 * 1024;

    private const CACHE_BYTES = 300 * 1024 * 1024;

    /** @return Collection<int, array{class: int, subject: string, title: string, code: string, chapters: int, language: string}> */
    public function all(): Collection
    {
        static $books;

        return $books ??= collect(json_decode(file_get_contents(resource_path('data/ncert.json')), true));
    }

    public function find(string $code): ?array
    {
        return $this->all()->firstWhere('code', $code);
    }

    public function officialUrl(array $book, ?int $chapter = null): string
    {
        return self::SITE.($chapter ? "textbook/pdf/{$book['code']}".sprintf('%02d', $chapter).'.pdf' : "textbook.php?{$book['code']}=0-{$book['chapters']}");
    }

    /** Path of the chapter PDF on this server, or null if NCERT has no usable file for it. */
    public function chapter(array $book, int $chapter): ?string
    {
        $disk = Storage::disk('local');
        $name = "ncert/{$book['code']}".sprintf('%02d', $chapter).'.pdf';
        if ($disk->exists($name)) {
            return $disk->path($name);
        }
        $disk->makeDirectory('ncert');
        $part = $disk->path('ncert/'.Str::random(20).'.part');
        try {
            $this->download($this->officialUrl($book, $chapter), $part);
            if (! is_file($part) || file_get_contents($part, length: 5) !== '%PDF-') {
                return null;
            }
            $this->makeRoom();
            rename($part, $disk->path($name));

            return $disk->path($name);
        } catch (ConnectionException|RequestException|\RuntimeException $e) {
            report($e);

            return null;
        } finally {
            is_file($part) && @unlink($part);
        }
    }

    /** NCERT often drops the connection part-way, so a broken download carries on from where it stopped. */
    private function download(string $url, string $part): void
    {
        $chunk = $part.'.chunk';
        $deadline = microtime(true) + 100;
        set_time_limit(180);
        try {
            for ($try = 1; ; $try++) {
                clearstatcache();
                $have = is_file($part) ? filesize($part) : 0;
                $status = 0;
                $failure = null;
                try {
                    $status = Http::timeout(max(5, (int) ($deadline - microtime(true))))->connectTimeout(10)->withUserAgent('Mozilla/5.0 (compatible; ExamReader)')
                        ->withHeaders($have ? ['Range' => "bytes={$have}-"] : [])
                        ->withOptions([
                            'sink' => $chunk, 'verify' => $this->trusted(), 'allow_redirects' => false,
                            'on_headers' => function ($response) use (&$status, $have) {
                                $status = $response->getStatusCode();
                                if ($have + (int) $response->getHeaderLine('Content-Length') > self::MAX_BYTES) {
                                    throw new \RuntimeException('NCERT chapter is too large');
                                }
                            },
                        ])->get($url)->throw()->status();
                } catch (ConnectionException $e) {
                    $failure = $e;
                }
                // 206 is the rest of the file. 200 is the whole file from the start.
                if (is_file($chunk) && in_array($status, [200, 206], true)) {
                    file_put_contents($part, fopen($chunk, 'rb'), $status === 206 ? FILE_APPEND : 0);
                }
                if (! $failure) {
                    return;
                }
                if ($try === 12 || microtime(true) > $deadline) {
                    throw $failure;
                }
                usleep(300_000);
            }
        } finally {
            is_file($chunk) && @unlink($chunk);
        }
    }

    /**
     * The system's certificate list plus Let's Encrypt's "Root YE" (from letsencrypt.org, signed by ISRG Root X2).
     * NCERT's certificate comes from it, and NCERT does not send the link to the older root that systems know.
     */
    private function trusted(): string|bool
    {
        $system = collect([ini_get('curl.cainfo'), ini_get('openssl.cafile'), '/etc/ssl/certs/ca-certificates.crt'])->first(fn ($f) => $f && @is_readable($f));
        if (! $system) {
            return true;
        }
        $file = Storage::disk('local')->path('ncert/trusted.pem');
        if (! is_file($file) || filemtime($file) < now()->subWeek()->timestamp) {
            file_put_contents($file, file_get_contents($system)."\n".file_get_contents(resource_path('openssl/isrg-root-ye.pem')), LOCK_EX);
        }

        return $file;
    }

    /** Drops abandoned downloads and the oldest chapters, so the cache never fills the disk. */
    private function makeRoom(): void
    {
        foreach (glob(Storage::disk('local')->path('ncert/*.part*')) as $left) {
            filemtime($left) < time() - 3600 && @unlink($left);
        }
        $files = collect(glob(Storage::disk('local')->path('ncert/*.pdf')))->sortBy(fn ($f) => filemtime($f));
        for ($total = $files->sum(fn ($f) => filesize($f)); $total > self::CACHE_BYTES && $files->isNotEmpty();) {
            $old = $files->shift();
            $total -= filesize($old);
            @unlink($old);
        }
    }
}
