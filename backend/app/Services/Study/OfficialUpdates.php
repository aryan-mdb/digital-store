<?php

namespace App\Services\Study;

use App\Jobs\AnnounceUpdates;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;

/**
 * Lists new answer keys, results, admit cards, exam dates and notices from exam board websites.
 * Only titles, dates and links are kept: the boards ask for permission before their files are republished.
 */
class OfficialUpdates
{
    /**
     * page: what is read. home: what people are sent to. link: which addresses count as notices.
     * list: addresses of single notices work only from inside the board's own website, so people are sent to its list of notices.
     * students: these boards also write to schools, so plain notices are left out.
     */
    private const BOARDS = [
        'PSSSB' => ['page' => 'https://sssb.punjab.gov.in/', 'link' => '~^https://sssb\.punjab\.gov\.in/.+\.pdf$~i'],
        'PPSC' => ['page' => 'https://ppsc.gov.in/', 'link' => '~^https://ppsc\.gov\.in/index\.aspx\?page=\d+&tabid=10&~i', 'list' => true],
        'SSC' => ['page' => 'https://ssc.gov.in/api/general-website/portal/records?page=1&limit=25&contentType=notice-boards&key=createdAt&order=DESC&isAttachment=true&language=english&attributes=id,headline,examId,contentType,redirectUrl,startDate,endDate,language,createdAt', 'home' => 'https://ssc.gov.in/', 'read' => 'ssc'],
        'Railway RRB' => ['page' => 'https://rrb.indianrailways.gov.in/chandigarh', 'read' => 'railway', 'list' => true],
        'UPSC' => ['page' => 'https://www.upsc.gov.in/active-examinations/', 'read' => 'upsc'],
        'PSEB' => ['page' => 'https://pseb.ac.in/', 'link' => '~^https://static\.pseb\.ac\.in/uploads/.+\.pdf$~i', 'students' => true],
        'CBSE' => ['page' => 'https://www.cbse.gov.in/cbsenew/cbse.html', 'link' => '~^https://www\.cbse\.gov\.in/cbsenew/documents/.+\.pdf$~i', 'students' => true],
        'NEET' => ['page' => 'https://neet.nta.nic.in/', 'link' => '~^https://cdnbbsr\.s3waas\.gov\.in/\w+/uploads/.+\.pdf$~i'],
        'JEE Main' => ['page' => 'https://jeemain.nta.nic.in/', 'link' => '~^https://cdnbbsr\.s3waas\.gov\.in/\w+/uploads/.+\.pdf$~i'],
    ];

    /** Railway notices carry only a number, so the exam behind it is named here. */
    private const RAILWAY = [
        '01/2026' => 'ALP', '02/2026' => 'Technician', '04/2026' => 'JE', '05/2026' => 'Paramedical', '06/2026' => 'NTPC Graduate', '07/2026' => 'NTPC Undergraduate', '08/2026' => 'Station Master',
        '01/2025' => 'ALP', '02/2025' => 'Technician', '03/2025' => 'Paramedical', '05/2025' => 'JE', '06/2025' => 'NTPC Graduate', '07/2025' => 'NTPC Undergraduate', '09/2025' => 'Group D',
        '01/2024' => 'ALP', '02/2024' => 'Technician', '03/2024' => 'JE', '04/2024' => 'Paramedical', '05/2024' => 'NTPC Graduate', '06/2024' => 'NTPC Undergraduate', '08/2024' => 'Group D',
    ];

    /** What the railway site calls a notice => [kind, words people know]. */
    private const RAILWAY_NOTICES = [
        'E-Call Letters' => ['admit_card', 'Admit card (e-call letter)'], 'City Intimation (Exam)' => ['admit_card', 'Exam city and date slip'], 'Exam Schedule' => ['exam_date', 'Exam schedule'],
        'Exam Results' => ['result', 'Result'], 'Selection List' => ['result', 'Selection list'], 'Objection Tracker' => ['answer_key', 'Answer key and objections'],
        'Notification' => ['recruitment', 'Notification'], 'Application (Special Notice)' => ['recruitment', 'Notice about applications'], 'Indicative Notice' => ['recruitment', 'Early notice of vacancies'],
        'Mock Test Link' => ['notice', 'Official mock test'], 'Document Verification' => ['notice', 'Document verification'], 'Special Notice on Examination' => ['notice', 'Special notice about the exam'], 'Medical Examination' => ['notice', 'Medical examination'],
    ];

    /** Exam days that a board gives only inside a PDF, copied by hand from it. The next one still to come is shown,
     *  until the board publishes a newer exam schedule: then these days may be wrong and disappear by themselves. */
    private const DAYS_IN_PDF = [
        'Railway RRB' => [
            ['cen' => '06/2026', 'title' => 'Railway NTPC Graduate CBT-1 (CEN 06/2026): 23, 24, 28, 29, 30 and 31 December 2026', 'published_on' => '2026-12-01', 'days' => ['2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'],
                'url' => 'https://rrb.indianrailways.gov.in/-/image/1796126438652Notice_regarding_Tentative_CBT-1_Exam_dates_under_CEN-06_2026_(NTPC_Graduate).pdf/examsDocuments'],
            ['cen' => '07/2026', 'title' => 'Railway NTPC Undergraduate CBT-1 (CEN 07/2026): 2, 4 to 9 and 11 January 2027', 'published_on' => '2026-12-08', 'days' => ['2027-01-02', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-11'],
                'url' => 'https://rrb.indianrailways.gov.in/-/image/1796730171756Tentative_schedule_notice_for_CBT-1_under_CEN__07-2026__English_(1).pdf/examsDocuments'],
        ],
    ];

    /** Checked in this order: a "result and marks" notice about an exam is a result, not an exam date. */
    private const KINDS = [
        'answer_key' => '/answer\s*-?keys?|objections?\b/i',
        'admit_card' => '/admit\s*card|hall\s*ticket|roll\s*no|call\s*letter|e-?admit/i',
        'result' => '/\bresults?\b|merit\s*list|cut\s*-?off|\bmarks\b|score\s*card|short\s*listed|shortlisting|selected\s*candidates|toppers/i',
        'exam_date' => '/date\s*-?sheet|time\s*(table|slot)|schedule|postpone|(exam|examination|test)s?\s*dates?|dates?\s*of\s*(the\s*)?[\w\s-]{0,25}(exam|test)|written\s*(exam|test)|re-?exam/i',
        'syllabus' => '/syllabus|sample\s*(question\s*)?papers?|exam\s*pattern/i',
        'recruitment' => '/recruitment|vacanc|advertisement|apply\s*online|application\s*form|registration|information\s*bulletin|correction\s*window|notice\s*of/i',
    ];

    /** Worth a notification. */
    public const IMPORTANT = ['answer_key', 'admit_card', 'result', 'exam_date'];

    private const EVERY_MINUTES = 14; // just under the 15 minutes between two runs of study:tick

    /** Older papers on the same page are not news. */
    private const DAYS = 120;

    /** @return list<string> */
    public static function boards(): array
    {
        return array_keys(self::BOARDS);
    }

    /** Reads one board, at most once every quarter of an hour. Problems are recorded, never thrown. */
    public function refresh(string $board, bool $force = false): void
    {
        $lock = "board_read:{$board}";
        if (! Cache::add($lock, 1, now()->addMinutes(self::EVERY_MINUTES)) && ! ($force && Cache::add("{$lock}:forced", 1, 60))) {
            return;
        }
        try {
            $this->take($board, $this->download(self::BOARDS[$board]['page']));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** Saves what a board's page says and tells people about news. */
    public function take(string $board, string $page): void
    {
        $first = DB::table('official_updates')->where('board', $board)->doesntExist();
        $items = $this->read($board, $page);
        $new = $this->save($board, $items, $first);
        DB::table('official_updates')->where('board', $board)->where('kind', 'schedule')->whereIn('url', array_column(self::DAYS_IN_PDF[$board] ?? [], 'url'))->whereNotIn('url', array_column($items, 'url'))->delete();
        Setting::set("official_updates_ok_{$board}", now()->toIso8601String());
        if (! $first && $new) { // the first reading of a board is its history, not news
            AnnounceUpdates::dispatch($board, $new);
        }
    }

    /** @return list<array{name: string, page: string}> boards not read for longer than usual */
    public function waiting(): array
    {
        $old = now()->subMinutes(self::EVERY_MINUTES + 6);

        return collect(self::BOARDS)->filter(fn ($b, $name) => ! ($at = Setting::get("official_updates_ok_{$name}")) || Carbon::parse($at)->lt($old))->map(fn ($b, $name) => ['name' => $name, 'page' => $b['page']])->values()->all();
    }

    /** @return list<int> ids of important items not seen before */
    private function save(string $board, array $items, bool $first): array
    {
        // Notices without a date, on a page read for the first time, are at most as new as the one above them.
        $above = now()->toDateString();
        foreach (array_reverse(array_keys($items)) as $i) {
            $above = $items[$i]['published_on'] ?? min($above, $items[$i]['month'] ?? $above);
            $items[$i]['found_at'] = $first && $above < now()->toDateString() ? "{$above} 12:00:00" : now();
        }
        $new = [];
        foreach ($items as $item) {
            $hash = hash('sha256', $item['url']);
            $dates = ['event_on' => $item['event_on'], 'apply_by' => $item['apply_by'] ?? null];
            if (DB::table('official_updates')->where('url_hash', $hash)->exists()) {
                // Boards do move their exams, and older rows were saved before notices were sorted by kind.
                DB::table('official_updates')->where('url_hash', $hash)->update(['kind' => $item['kind'], ...array_filter(['published_on' => $item['published_on']]), ...($item['event_on'] ? $dates : [])]);

                continue;
            }
            $added = DB::table('official_updates')->insertOrIgnore([
                'board' => $board, 'title' => $item['title'], 'url' => $item['url'], 'url_hash' => $hash, 'kind' => $item['kind'],
                'published_on' => $item['published_on'], ...$dates, 'found_at' => $item['found_at'],
            ]);
            if ($added && in_array($item['kind'], self::IMPORTANT, true)) {
                $new[] = (int) DB::table('official_updates')->where('url_hash', $hash)->value('id');
            }
        }

        return $new;
    }

    /**
     * PSSSB's server lacks secure renegotiation, which OpenSSL 3 refuses. A separate curl process
     * allows it for these public pages alone, so payments and sign-in keep the strict setting.
     */
    private function download(string $url): string
    {
        return Process::timeout(30)->env(['OPENSSL_CONF' => resource_path('openssl/legacy-server.cnf')])
            ->run(['curl', '-sSfL', '--compressed', '--proto', '=https', '--proto-redir', '=https', '--connect-timeout', '8', '--max-time', '25', '--max-filesize', '5000000', '-A', 'Mozilla/5.0 (compatible; ExamReader)', $url])
            ->throw()->output();
    }

    /**
     * Oldest first, so ids follow the order of the page.
     *
     * @return list<array{title: string, url: string, kind: string, published_on: ?string, event_on: ?string, apply_by?: ?string}>
     */
    public function read(string $board, string $page): array
    {
        $about = self::BOARDS[$board];
        $rows = match ($about['read'] ?? 'links') {
            'ssc' => $this->ssc($page),
            'upsc' => $this->upsc($page),
            'railway' => $this->railway($page),
            default => $this->links($page, $about['page'], $about['link']),
        };
        if (! $rows) {
            throw new \RuntimeException("No notices found on the {$board} page.");
        }
        $oldest = now()->subDays(self::DAYS)->toDateString();
        $rows = array_filter($rows, fn ($r) => ($r['published_on'] ?? $r['month'] ?? $oldest) >= $oldest && ! (($about['students'] ?? false) && in_array($r['kind'], ['notice', 'recruitment'], true)));

        return [...$this->daysInPdf($board, $rows), ...array_reverse(array_slice(array_values($rows), 0, 40))];
    }

    private function links(string $page, string $home, string $wanted): array
    {
        $found = [];
        foreach ($this->dom($page)->getElementsByTagName('a') as $a) {
            $url = $this->absolute(trim($a->getAttribute('href')), $home);
            $raw = Str::squish($a->textContent);
            if (Str::length($raw) > 15 && preg_match($wanted, $url)) {
                $found[$url] ??= $this->item($raw, $url);
            }
        }

        return array_values($found);
    }

    private function ssc(string $json): array
    {
        return collect(json_decode($json, true, flags: JSON_THROW_ON_ERROR)['data'] ?? [])->map(function ($r) {
            $path = str_replace('\\', '/', $r['attachments'][0]['path'] ?? '');
            $title = Str::squish(preg_replace('/[\x{200B}-\x{200D}\x{FEFF}]/u', '', html_entity_decode(strip_tags((string) ($r['headline'] ?? '')))));

            return $title && preg_match('~^uploads/[\w./ ()&,-]+\.pdf$~i', $path) && ! str_contains($path, '..')
                ? [...$this->item($title, 'https://ssc.gov.in/api/attachment/'.str_replace(' ', '%20', $path)), 'published_on' => $this->date(substr((string) ($r['createdAt'] ?? ''), 0, 10))]
                : null;
        })->filter()->values()->all();
    }

    /** One line for each notice: "(07/2026) E-Call Letters (29-12-2026)". */
    private function railway(string $page): array
    {
        $found = [];
        foreach ($this->dom($page)->getElementsByTagName('a') as $a) {
            if (! preg_match('~^\(((?:RPF )?\d\d/20\d\d)\)\s*(.+?)\s*\((\d\d)-(\d\d)-(20\d\d)\)$~u', Str::squish(str_replace("\u{A0}", ' ', $a->textContent)), $m) || ! isset(self::RAILWAY_NOTICES[$m[2]])) {
                continue;
            }
            [$kind, $words] = self::RAILWAY_NOTICES[$m[2]];
            $day = $this->date("{$m[5]}-{$m[4]}-{$m[3]}");
            // The same address is used again for later notices, so the date makes each one different.
            $url = 'https://rrb.indianrailways.gov.in/getdata?loc=chandigarh&cenum='.rawurlencode($m[1]).'&category='.rawurlencode($m[2])."#{$day}";
            $found[$url] = ['title' => 'Railway '.(isset(self::RAILWAY[$m[1]]) ? self::RAILWAY[$m[1]].' ' : '')."(CEN {$m[1]}): {$words}", 'url' => $url, 'kind' => $kind, 'published_on' => $day, 'event_on' => null];
        }
        usort($found, fn ($a, $b) => $b['published_on'] <=> $a['published_on']);

        return $found;
    }

    private function daysInPdf(string $board, array $rows): array
    {
        $changed = fn ($e) => collect($rows)->contains(fn ($r) => $r['kind'] === 'exam_date' && str_contains($r['title'], "CEN {$e['cen']})") && $r['published_on'] > $e['published_on']);

        return collect(self::DAYS_IN_PDF[$board] ?? [])->reject($changed)->map(fn ($e) => ['title' => $e['title'], 'url' => $e['url'], 'kind' => 'schedule', 'published_on' => $e['published_on'], 'event_on' => collect($e['days'])->first(fn ($d) => $d >= Progress::today()->toDateString())])->filter(fn ($e) => $e['event_on'])->values()->all();
    }

    /** UPSC publishes when each exam starts and until when people can apply. */
    private function upsc(string $page): array
    {
        $found = [];
        foreach ($this->dom($page)->getElementsByTagName('a') as $a) {
            $text = Str::squish($a->textContent);
            $path = $a->getAttribute('href');
            if (! preg_match('~^/active-examinations/[\w-]+/$~', $path) || ! preg_match('/Commencement of Examination\s*(\d{1,2} \w{3} \d{4})/', $text, $starts)) {
                continue;
            }
            preg_match('/submission of Application\s*(\d{1,2} \w{3} \d{4})/', $text, $last);
            $title = trim(Str::after((string) $a->getAttribute('aria-label'), 'View details for '));
            $found[] = [
                'title' => Str::limit($title ?: trim(Str::before(Str::after($text, 'View Exam Details'), 'Examination Notice')), 490), 'url' => 'https://www.upsc.gov.in'.$path, 'kind' => 'schedule',
                'published_on' => null, 'event_on' => $this->date($starts[1]), 'apply_by' => isset($last[1]) ? $this->date($last[1]) : null,
            ];
        }

        return $found;
    }

    private function item(string $raw, string $url): array
    {
        $title = trim(preg_replace(['/\(\s*[\d.]+\s*[KM]B\s*\)/i', '/\s*uploaded on\s*[\d.\/-]+/i'], '', $raw), " \t-–—|");
        if (mb_strtoupper($title) === $title || mb_strtolower($title) === $title) {
            $title = Str::ucfirst(mb_strtolower($title)); // whole titles in capitals are hard to read
            $title = preg_replace_callback('/\b(punjab|psssb|ppsc|pscsccec?|group-[a-d]|ssc|omr|mains|sc|st|bc|january|february|march|april|june|july|august|september|october|november|december)\b/', fn ($m) => strlen($m[1]) < 5 || str_starts_with($m[1], 'ps') || str_starts_with($m[1], 'pp') ? mb_strtoupper($m[1]) : Str::title($m[1]), $title);
        }
        $kind = 'notice';
        $words = preg_replace('/\(?\s*adv(er)?t\w*\.?\s*no[^)]*\)?/i', '', $title); // "(Advertisement No. 7 of 2026)" is in every PSSSB title
        foreach (self::KINDS as $name => $pattern) {
            if (preg_match($pattern, $words) && ! ($name === 'exam_date' && preg_match('/\b(fees?|migration|transfer)\b/i', $words))) {
                $kind = $name;
                break;
            }
        }

        return ['title' => Str::limit($title, 490), 'url' => $url, 'kind' => $kind, ...$this->published($raw, $url), 'event_on' => $this->paperOn($title, $kind)];
    }

    /** Boards put the date of a notice in its title or file name. */
    private function published(string $title, string $url): array
    {
        $date = match (true) {
            (bool) preg_match('/(?:uploaded on|dated)[\s-]*(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)/i', $title.' '.basename($url), $m) => $this->date("{$m[3]}-{$m[2]}-{$m[1]}"),
            (bool) preg_match('~/uploads/(1\d{9})_~', $url, $m) => Carbon::createFromTimestamp((int) $m[1], 'Asia/Kolkata')->toDateString(),
            (bool) preg_match('~/uploads/20\d\d/\d\d/(20\d\d)(\d\d)(\d\d)\d~', $url, $m) => $this->date("{$m[1]}-{$m[2]}-{$m[3]}"),
            (bool) preg_match('~_(\d\d)(\d\d)(20\d\d)\.pdf$~i', $url, $m) => $this->date("{$m[3]}-{$m[2]}-{$m[1]}"),
            default => null,
        };
        $month = preg_match('~/uploads/(20\d\d)/(\d\d)/~', $url, $m) ? Carbon::create((int) $m[1], (int) $m[2])->endOfMonth()->toDateString() : null;

        return ['published_on' => $date && $date <= now()->addDay()->toDateString() ? $date : null, 'month' => $month];
    }

    /** Only a date written right after the word exam, and still to come, is taken as the date of the paper. */
    private function paperOn(string $title, string $kind): ?string
    {
        if (in_array($kind, ['answer_key', 'result', 'recruitment'], true) || ! preg_match('/(?:exam|examination|test|paper)s?\b(?:(?!dated|last date|apply|upload)[^.;]){0,45}?\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)/i', $title, $m)) {
            return null;
        }
        $date = $this->date("{$m[3]}-{$m[2]}-{$m[1]}");

        return $date && $date > now()->toDateString() ? $date : null;
    }

    private function date(string $text): ?string
    {
        try {
            $parts = date_parse($text);

            return $parts['error_count'] || ! checkdate((int) $parts['month'], (int) $parts['day'], (int) $parts['year']) ? null : sprintf('%04d-%02d-%02d', $parts['year'], $parts['month'], $parts['day']);
        } catch (\Throwable) {
            return null;
        }
    }

    private function absolute(string $href, string $home): string
    {
        $root = parse_url($home, PHP_URL_SCHEME).'://'.parse_url($home, PHP_URL_HOST);

        return str_replace(' ', '%20', match (true) {
            (bool) preg_match('~^https?://~i', $href) => $href,
            (bool) preg_match('~^[a-z][a-z\d+.-]*:~i', $href) => '', // javascript:, mailto:
            str_starts_with($href, '//') => 'https:'.$href,
            str_starts_with($href, '/') => $root.$href,
            default => Str::beforeLast($home, '/').'/'.$href,
        });
    }

    private function dom(string $page): \DOMDocument
    {
        $dom = new \DOMDocument();
        @$dom->loadHTML('<?xml encoding="utf-8">'.$page, LIBXML_NONET);

        return $dom;
    }

    /** Where a click goes, and what to look for when that is a list. */
    private function address(object $u): array
    {
        $about = self::BOARDS[$u->board] ?? [];
        if (! ($about['list'] ?? false)) {
            return ['find' => null];
        }
        parse_str((string) parse_url($u->url, PHP_URL_QUERY), $query);
        $find = match (true) {
            isset($query['cenum'], $query['category']) => "({$query['cenum']}) {$query['category']}".($u->published_on ? ' ('.Carbon::parse($u->published_on)->format('d-m-Y').')' : ''), // word for word as Railway writes it
            (bool) preg_match('~CEN (\d\d/20\d\d)~', $u->title, $m) => "({$m[1]})",
            default => $u->title,
        };

        return ['url' => $about['home'] ?? $about['page'], 'find' => $find];
    }

    /** News for everyone: newest first, and the papers still to come, soonest first. */
    public function latest(int $limit = 15, ?string $kind = null, ?string $board = null, int $exams = 12): array
    {
        $shape = fn ($u) => [
            ...collect((array) $u)->except('found_at')->all(), ...$this->address($u), 'published_on' => $u->published_on ? substr((string) $u->published_on, 0, 10) : null,
            'event_on' => $u->event_on ? substr((string) $u->event_on, 0, 10) : null, 'apply_by' => $u->apply_by ? substr((string) $u->apply_by, 0, 10) : null,
            'found_at' => Carbon::parse($u->found_at, 'UTC')->toIso8601String(), // with its time zone, or browsers read it as local time
        ];
        $columns = ['id', 'board', 'kind', 'title', 'url', 'published_on', 'event_on', 'apply_by', 'found_at'];
        $table = fn () => DB::table('official_updates')->when($board, fn ($q) => $q->where('board', $board));

        return [
            'items' => $table()->where('kind', '!=', 'schedule')->when($kind, fn ($q) => $q->where('kind', $kind))
                ->orderByRaw('COALESCE(published_on, DATE(found_at)) DESC')->orderByDesc('id')->limit($limit)->get($columns)->map($shape),
            'exams' => $table()->where('event_on', '>=', Progress::today()->toDateString())->orderBy('event_on')->limit($exams)->get($columns)->map($shape),
            'boards' => collect(self::BOARDS)->map(fn ($b, $name) => ['name' => $name, 'url' => $b['home'] ?? $b['page'], 'checked_at' => Setting::get("official_updates_ok_{$name}")])->values(),
        ];
    }
}
