<?php

namespace App\Services\Study;

use App\Models\Setting;
use Carbon\CarbonInterface;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Headlines of the last year that matter for government exams.
 *
 * own:  written for this site in three languages (resources/study/affairs.php).
 * wiki: Wikipedia's list of the year in India and its page for each day. Free to use with credit (CC BY-SA 4.0).
 * pib:  the public news feed of the Press Information Bureau: headline and link only.
 *
 * Other news sites, Akashvani included, do not allow their news to be published again, so they are not read.
 */
class CurrentAffairs
{
    public const TOPICS = ['national', 'world', 'economy', 'science', 'defence', 'sports', 'awards', 'people', 'environment', 'schemes'];

    private const FEEDS = ['en' => 'https://www.pib.gov.in/RssMain.aspx?ModId=6&reg=3&lang=1', 'hi' => 'https://www.pib.gov.in/RssMain.aspx?ModId=6&reg=3&lang=2'];

    private const DAYS = 366;

    private const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';

    /** The first topic that fits is used. */
    private const TOPIC_WORDS = [
        'awards' => '/\b(awards?|awarded|Nobel|Bharat Ratna|Padma|Booker|Oscars?|Academy Award|Grammy|laureate|Jnanpith|Sahitya Akademi|Miss (World|Universe)|honou?red with|prize|UNESCO|World Heritage)\b|पुरस्कार|सम्मान/iu',
        'sports' => '/\b(cricket|T20|ODI|Test match|World Cup|Olympic|Paralympic|Asian Games|Commonwealth Games|FIFA|FIDE|chess|hockey|badminton|tennis|Grand Slam|Wimbledon|Open title|championships?|medals?|IPL|Premier League|kabaddi|wrestl\w+|box(er|ing)|athlet\w+|Grand Prix|footballe?r?|sports?|marathon|Khelo India)\b|खेल|क्रिकेट|पदक|ओलंपिक/iu',
        'defence' => '/\b(navy|naval|army|air force|IAF|DRDO|missiles?|warships?|frigates?|submarines?|fighter jets?|military exercise|joint exercise|armed forces|defen[cs]e|BSF|CRPF|INS [A-Z]\w+|Rafale|Tejas|Chief of (Army|Naval|Air|Defence))\b|नौसेना|थल सेना|वायु ?सेना|रक्षा/iu',
        'science' => '/\b(ISRO|NASA|satellites?|spacecraft|rockets?|space station|Gaganyaan|Chandrayaan|lunar|Moon|Mars|asteroid|reactor|quantum|artificial intelligence|\bAI\b|semiconductors?|vaccines?|scientists?|telescope|supercomputer|genome)\b|इसरो|उपग्रह|विज्ञान|क्वांटम/iu',
        'environment' => '/\b(climate|tigers?|cheetahs?|wildlife|national park|Ramsar|wetlands?|forests?|cyclone|earthquake|biodiversity|emissions?|COP ?\d\d|renewable|solar|monsoon|heatwaves?|pollution|species)\b|पर्यावरण|जलवायु|वन्यजीव/iu',
        'people' => '/\b(appointed|sworn in|takes? oath|took oath|assumes? (office|charge|chair\w*)|elected|re-?elected|resigns?|resignation|steps? down|chief justice|new (chief minister|governor|president|prime minister)|chief minister of|chairperson|chairship|director general|secretary-general|succeeds?|dies|passes away|named as)\b|नियुक्त|पदभार|शपथ|निधन/iu',
        'schemes' => '/\b(schemes?|yojana|mission|abhiyan|portal|campaign|programme launched|initiative)\b|योजना|मिशन|अभियान|पोर्टल/iu',
        'economy' => '/\b(GDP|RBI|Reserve Bank|repo rate|inflation|budget|GST|exports?|imports?|trade|tariffs?|crore|rupee|bank(ing|s)?|stock|economy|economic|investment|industr\w+|IMF|World Bank|SEBI|tax(es)?|fiscal|market|billion|trillion)\b|करोड़|अर्थव्यवस्था|निर्यात|जीडीपी|बजट|बैंक/iu',
    ];

    /** Crime and accidents are news, but no exam asks about them. */
    private const SKIP = '/\b(killed|kills?|killing|dead|death toll|people die|workers die|family members|drown\w*|electrocut\w+|hospitali[sz]ed|earthquake|protest\w*|hunger strike|demand(ing|s)? (the|his|her) resignation|privilege notice|detain\w*|writes? to|urg(es|ing)|chargesheet|convict\w*|sentences?d?|discharges|attack(s|ed)?|clash\w*|massacre|hijack\w*|escape\w*|gherao|purification|meets|refuses|police|bail|stag(es|ed) |violence|Cockroach|injur\w+|murder\w*|rapes?|raped|lynch\w*|stampede|collapses?|suicide|derail\w*|crash(es|ed)?|explosion|blast|shooting|shot|stabb\w+|kidnap\w*|abduct\w*|bodies|assault\w*|arrest\w*|gang|wounded|casualties|airstrikes?|drone strikes?|hostages?|bus|gorge|poison\w*|lawsuit|sues|allegations?|riot\w*|genocide|war crimes|troops|ceasefire|ship|tanker|wildfires?|floods?|avalanche|landslides?|outage|American football|college (football|basketball)|NCAA|NBA|NFL|stock car|IndyCar|open-wheel|horse racing|racehorse|golf|flag football|sailing|motion of no.confidence|gas price|travel (alert|advisory)|recalls?|Knesset speaker|no intention|provisional results|preliminary results|exit poll|nominations for|longlist|beauty pageant|(Belmont|Preakness) Stakes|box office|burned to death|assassination|abusing|witchcraft|shoots|stock exchanges|controversy|projects that|adoption|group.stage|round of (16|32)|third.place|halftime|knockout stage|opening match)\b/i';

    private const KEEP_ANYWAY = '/\b(landfall|(sworn in|oath|elected|appointed|inaugurated|selected|replaced|succeed\w*).{0,60}\b(chief minister|prime minister|president|minister|governor|chief justice)|(chief minister|prime minister|president|minister|governor|chief justice).{0,60}(sworn in|oath|elected|appointed|dies|resigns|killed|replaced)|Supreme Court.{0,40}(rules|upholds|allows)|passes the|first (Indian|woman|country))\b/i';

    /** World news is only taken when it is of a kind that exams ask about: heads of state, treaties, summits, great prizes, space, and world bodies. */
    private const WORLD = '/(elected|sworn in|takes office|appointed|becomes|inaugurated).{0,45}\b(president|prime minister|chancellor|supreme leader|king|queen|secretary-general)\b|\b(president|prime minister|chancellor)\b.{0,40}\b(is elected|sworn in|takes office)|\b(Nobel|Booker|Oscars?|Academy Awards?|BAFTA Awards|Grammy Awards|Ballon d.Or|Golden (Bear|Lion|Palm)|Palme d.Or)\b|\b(signs?|signed|ratif\w+|enters? into force|expires)\b.{0,80}\b(treaty|free trade)|\b(treaty|free trade agreement)\b.{0,60}\b(signs?|signed|ratif\w+|enters? into force|expires)|\bsummit\b.{0,60}\b(is held|begins|opens|concludes|ends|hosted)|\b(NASA|JAXA|ESA|CNSA)\b.{0,40}\blaunch|\bwithdraw\w*.{0,20}\bfrom (the )?(World Health Organization|United Nations|NATO|UNESCO|OPEC|European Union)|\bjoins (the )?(NATO|BRICS|European Union|eurozone|United Nations|SCO|ASEAN)|adopts the euro|in a referendum|\bwins? (the )?(\d{4} )?(\w+ )?(FIFA|ICC|FIH|World Cup|World Chess)|\bfirst (woman|human|person)\b|public health emergency|(Olympics|Asian Games|Commonwealth Games).{0,20}\b(opens?|begins?|ends?|close)/i';

    private const WORLD_PARTS = ['International relations', 'Politics and elections', 'Business and economy', 'Science and technology', 'Sports', 'Sport', 'Arts and culture', 'Health and environment'];

    private const PIB_SKIP = '/\b(greets?|greetings|condol\w+|grief|anguish|pays? (homage|tributes?)|wishes|extends|remembers|thanks|birthday|Subhashitam|Text of|RFP|tenders?|e-auction|meets|meeting with|calls? on|called on|interacts|press (note|conference|briefing)|addresses|shares|bows|visits?|to visit|reviews?|curtain raiser|posters?|corrigendum|CCI)\b|सीसीआई|बधाई|शुभकामना|शोक|दुख|श्रद्धांजलि|सुभाषित|मुलाकात|भेंट|मूल पाठ|साझा|स्मरण|नमन|दौरा|प्रेस कॉन्फ्रेंस|संबोधित/iu';

    private const PIB_KEEP = '/\b(launch\w*|inaugurat\w*|unveil\w*|schemes?|mission|yojana|appoint\w*|assumes?|awards?|first|index|rank\w*|GDP|inflation|exports?|agreements?|MoUs?|summit|exercise|commissioned|cabinet|approv\w*|bills?|acts?|policy|satellite|ISRO|DRDO|INS|record|UNESCO|festival|estimates?|growth|sanctioned|released|world|global|national|calendar|year[- ]end)\b|शुभारंभ|उद्घाटन|योजना|मिशन|नियुक्त|पदभार|पुरस्कार|पहल[ाी]|सूचकांक|समझौता|शिखर|अभ्यास|मंत्रिमंडल|मंजूरी|विधेयक|नीति|उपग्रह|रिकॉर्ड|वृद्धि|करोड़|राष्ट्रीय|वर्षांत/iu';

    /** Called every quarter of an hour. Problems are recorded, never thrown. */
    public function refresh(): void
    {
        foreach (self::FEEDS as $lang => $feed) {
            $this->attempt("affairs_pib_{$lang}", 14, fn () => $this->takeFeed($lang, $this->http()->get($feed)->throw()->body()));
        }
        $this->attempt('affairs_wiki', 180, function () {
            $this->takeOwn();
            $this->takeSnapshot();
            $today = Progress::today();
            $this->takePages(["{$today->year} in India", ($today->year - 1).' in India']);
            // People still add to the last days. After a longer sleep, or a pause Wikipedia asked for, go on from the day reached.
            $from = min($today->subDays(12)->toDateString(), Setting::get('affairs_reached') ?? $this->oldest());
            $this->takeDays(Carbon::parse($from), $today, fn (string $day) => Setting::set('affairs_reached', $day));
        });
        DB::table('current_affairs')->where('happened_on', '<', $this->oldest())->delete();
    }

    private function attempt(string $name, int $minutes, callable $work): void
    {
        if (! Cache::add($name, 1, now()->addMinutes($minutes))) {
            return;
        }
        try {
            $work();
            Setting::set('affairs_checked', now()->toIso8601String());
        } catch (\Throwable $e) {
            Cache::put($name, 1, now()->addMinutes(14)); // try again at the next round
            report($e);
        }
    }

    private function http()
    {
        return Http::timeout(30)->connectTimeout(10)->retry([4000, 9000], when: fn ($e) => $e instanceof RequestException && $e->response->status() === 429 && ! app()->runningUnitTests())->withUserAgent('ExamReader/1.0 (study site; reads a few pages every three hours)');
    }

    private function oldest(): string
    {
        return Progress::today()->subDays(self::DAYS)->toDateString();
    }

    public function takeOwn(): void
    {
        $rows = array_map(fn ($a) => ['topic' => $a[1], 'happened_on' => $a[0], 'texts' => ['en' => $a[2], 'hi' => $a[3], 'pa' => $a[4]], 'url' => 'https://en.wikipedia.org/wiki/'.$a[5]], require resource_path('study/affairs.php'));
        $this->store('own', 'own', 'all', $rows);
    }

    /** The year before this feature began, saved with the code so that a new site need not ask Wikipedia for 366 pages. */
    private function takeSnapshot(): void
    {
        $file = resource_path('study/affairs-year.json');
        if (Setting::get('affairs_reached') !== null || ! is_file($file)) {
            return;
        }
        $saved = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
        foreach (collect($saved['rows'])->groupBy(0) as $page => $rows) {
            $url = 'https://en.wikipedia.org/wiki/'.str_replace(' ', '_', $page);
            $this->store('wiki', $page, 'en', $rows->map(fn ($r) => ['happened_on' => $r[1], 'topic' => $r[2], 'texts' => ['en' => $r[3]], 'url' => $url])->all());
        }
        Setting::set('affairs_reached', $saved['until']);
    }

    private function takeDays(CarbonInterface $from, CarbonInterface $to, callable $reached): void
    {
        $days = collect();
        for ($day = Carbon::parse($from); $day->toDateString() <= $to->toDateString(); $day->addDay()) {
            $days->put($day->toDateString(), 'Portal:Current events/'.$day->format('Y F j'));
        }
        foreach ($days->chunk(20) as $some) {
            $this->takePages($some->values()->all());
            $reached($some->keys()->last());
            app()->runningUnitTests() || sleep(1);
        }
    }

    /** @param string[] $titles up to 50 pages in one request */
    private function takePages(array $titles): void
    {
        $pages = $this->http()->get('https://en.wikipedia.org/w/api.php', [
            'action' => 'query', 'prop' => 'revisions', 'rvprop' => 'content', 'rvslots' => 'main', 'format' => 'json', 'formatversion' => 2, 'maxlag' => 5, 'titles' => implode('|', $titles),
        ])->throw()->json('query.pages');
        if (! is_array($pages)) {
            throw new \RuntimeException('Wikipedia sent no pages.');
        }
        foreach ($pages as $page) {
            if ($text = $page['revisions'][0]['slots']['main']['content'] ?? null) {
                $this->takePage($page['title'], $text);
            }
        }
    }

    public function takePage(string $title, string $text): void
    {
        $url = 'https://en.wikipedia.org/wiki/'.str_replace(' ', '_', $title);
        $rows = preg_match('~^Portal:Current events/(\d{4} \w+ \d+)$~', $title, $m) ? $this->day($text, Carbon::createFromFormat('!Y F j', $m[1])->toDateString()) : $this->year($text, (int) $title);
        $this->store('wiki', $title, 'en', array_map(fn ($r) => [...$r, 'url' => $url], $rows));
    }

    /** "*19 January – text", or the date alone and its news on the lines below with two stars. */
    private function year(string $text, int $year): array
    {
        $events = Str::before(Str::after($text, '==Events=='), '==Deaths==');
        if ($events === $text && preg_match('/==\s*Events\s*==(.*?)\n==[^=]/s', $text, $m)) {
            $events = $m[1];
        }
        $date = null;
        $rows = [];
        foreach (explode("\n", $this->withoutNotes($events)) as $line) {
            if (! preg_match('/^(\*+)\s*(.*)$/u', trim($line), $m)) {
                continue;
            }
            [, $stars, $words] = $m;
            if ($stars === '*') {
                $date = null;
                if (preg_match('/^(\d{1,2})(?:\s*(?:'.self::MONTHS.'))?(?:\s*[–-]\s*\d{1,2})?\s*('.self::MONTHS.')?\s*(?:[–-]\s*\d{1,2}\s*(?:'.self::MONTHS.')\s*)?[–:-]?\s*(.*)$/u', $words, $d) && preg_match('/\b('.self::MONTHS.')\b/', $words, $month)) {
                    $date = rescue(fn () => Carbon::createFromFormat('!j F Y', "{$d[1]} {$month[1]} {$year}")->toDateString(), null, false);
                    $words = $d[3];
                }
            }
            $words = $this->plain($words);
            if ($date && Str::length($words) > 25 && $this->useful($words)) {
                $rows[] = ['happened_on' => $date, 'texts' => ['en' => $words], 'topic' => $this->topic($words, 'national')];
            }
        }

        return $rows;
    }

    /** News about India first, then the one or two world events that exams ask about. */
    private function day(string $text, string $date): array
    {
        [$part, $india, $world] = ['', [], []];
        foreach (explode("\n", $text) as $line) {
            if (preg_match("/^(?:'''|;)\s*(.+?)\s*(?:''')?$/u", trim($line), $m)) {
                $part = trim($m[1], " ':");
            } elseif (preg_match('/^\*+\s*(.+\[https?:.+)$/u', trim($line), $m)) { // only lines that name their source
                $words = $this->plain($m[1]);
                if (Str::length($words) < 40 || ! $this->useful($words)) {
                    continue;
                }
                $row = ['happened_on' => $date, 'texts' => ['en' => $words]];
                if (preg_match('/\bIndia(n|n-\w+)?s?\b(?! Ocean| Wells|\w)/', $words)) {
                    $india[] = [...$row, 'topic' => $this->topic($words, 'national')];
                } elseif (in_array($part, self::WORLD_PARTS, true) && preg_match(self::WORLD, $words)) {
                    $world[] = [...$row, 'topic' => $this->topic($words, 'world')];
                }
            }
        }

        return [...$india, ...array_slice($world, 0, 2)];
    }

    public function takeFeed(string $lang, string $xml): void
    {
        $feed = simplexml_load_string(ltrim($xml, "\u{FEFF} \r\n"), options: LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        if (! $feed || ! count($feed->channel->item)) {
            throw new \RuntimeException('The PIB feed is empty.');
        }
        $rows = [];
        foreach ($feed->channel->item as $item) {
            $words = Str::squish(html_entity_decode((string) $item->title, ENT_QUOTES | ENT_HTML5));
            // The Hindi address of the feed is also given for English at times, so the script decides.
            $fits = (bool) preg_match('/\p{Devanagari}/u', $words) === ($lang === 'hi');
            if ($fits && preg_match('~^https://(www\.)?pib\.gov\.in/PressRelease\w*\.aspx\?PRID=\d+~', (string) $item->link) && Str::length($words) > 25 && ! preg_match(self::PIB_SKIP, $words) && preg_match(self::PIB_KEEP, $words)) {
                $rows[] = ['happened_on' => Progress::today()->toDateString(), 'texts' => [$lang => Str::limit($words, 390)], 'topic' => $this->topic($words, 'national'), 'url' => (string) $item->link];
            }
        }
        $this->store('pib', "pib {$lang}", $lang, $rows, keep: true);
    }

    private function useful(string $words): bool
    {
        return ! preg_match(self::SKIP, $words) || preg_match(self::KEEP_ANYWAY, $words) && ! preg_match('/\b(murder|rape|assassination|bus|gorge|stab\w*|refuses|privilege)\b/i', $words);
    }

    private function topic(string $words, string $else): string
    {
        foreach (self::TOPIC_WORDS as $topic => $pattern) {
            if (preg_match($pattern, $words)) {
                return $topic;
            }
        }

        return $else;
    }

    /** @param bool $keep a feed shows only its newest items, so older ones stay. A page is saved as it is now. */
    private function store(string $source, string $page, string $lang, array $rows, bool $keep = false): void
    {
        $old = DB::table('current_affairs')->where('page', $page);
        if (! $rows && ! $keep && (clone $old)->count() > 4) {
            return; // someone emptied the page
        }
        $ours = $source === 'wiki' && $rows ? DB::table('current_affairs')->where('source', 'own')->whereBetween('happened_on', [Carbon::parse(min(array_column($rows, 'happened_on')))->subDays(2)->toDateString(), Carbon::parse(max(array_column($rows, 'happened_on')))->addDays(2)->toDateString()])->get(['happened_on', 'texts']) : collect();
        $hashes = [];
        foreach ($rows as $row) {
            if ($row['happened_on'] > Progress::today()->toDateString() || $row['happened_on'] < $this->oldest() || $ours->isNotEmpty() && $this->told($row, $ours)) {
                continue;
            }
            // A PIB release keeps its address when its headline is corrected.
            $hashes[] = $hash = hash('sha256', $source === 'pib' ? $row['url'] : "{$source}|{$row['happened_on']}|".mb_strtolower($row['texts']['en']));
            $data = ['texts' => json_encode($row['texts'], JSON_UNESCAPED_UNICODE), 'topic' => $row['topic'], 'updated_at' => now()];
            if (! DB::table('current_affairs')->where('hash', $hash)->update($data)) {
                DB::table('current_affairs')->insertOrIgnore([...$data, 'source' => $source, 'page' => $page, 'lang' => $lang, 'happened_on' => $row['happened_on'], 'url' => $row['url'], 'hash' => $hash, 'created_at' => now()]);
            }
        }
        $keep || $old->whereNotIn('hash', $hashes)->delete();
    }

    /** True when our own list already has this event. */
    private function told(array $row, Collection $ours): bool
    {
        $words = fn (string $text) => array_unique(preg_split('/[^a-z0-9]+/', preg_replace('/\b(the|and|for|with|from|india|indian|first|new|has|its|was|are)\b/', '', strtolower($text)), flags: PREG_SPLIT_NO_EMPTY));
        $mine = $words($row['texts']['en']);

        return $ours->contains(function ($o) use ($mine, $words, $row) {
            $theirs = $words(json_decode($o->texts, true)['en']);

            return abs(Carbon::parse($o->happened_on)->diffInDays($row['happened_on'])) <= 2 && count(array_intersect($mine, $theirs)) >= max(3, 0.34 * min(count($theirs), count($mine)));
        });
    }

    private function withoutNotes(string $text): string
    {
        return preg_replace(['/<!--.*?-->/s', '~<ref[^>/]*/>~i', '~<ref.*?</ref>~is'], '', $text);
    }

    /** Wiki code to words. */
    private function plain(string $text): string
    {
        $text = $this->withoutNotes($text);
        $text = preg_replace(['/\{\{convert\|([\d.,]+)\|([^|}]+)[^}]*\}\}/i', '/\{\{(?:nowrap|nobr|lang\|\w+|ill|interlanguage link|flag\w*|small)\|([^|{}]+)[^{}]*\}\}/i'], ['$1 $2', '$1'], $text);
        for ($i = 0; $i < 3; $i++) {
            $text = preg_replace('/\{\{[^{}]*\}\}/', '', $text);
        }
        $text = preg_replace(['/\[\[(?:File|Image):[^\]]*\]\]/i', '/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/', '/\[https?:[^\]]*\]/', "/'{2,}/"], ['', '$1', '', ''], $text);
        $text = Str::squish(str_replace("\u{A0}", ' ', html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5)));

        return Str::limit(rtrim(preg_replace('/\s+([.,;:])/', '$1', $text), ' ,;'), 390);
    }

    /** One month, or the newest across months when no month is given. */
    public function list(string $lang, ?string $month, ?string $topic, ?string $search, int $limit, bool $main = false): array
    {
        // Hindi has its own government headlines. Wikipedia's are in English for everyone.
        $all = fn () => DB::table('current_affairs')->where(fn ($q) => $q->where('lang', 'all')->orWhere('source', 'wiki')->orWhere('lang', $lang === 'hi' ? 'hi' : 'en'));
        $months = $all()->pluck('happened_on')->countBy(fn ($d) => substr((string) $d, 0, 7))->sortKeysDesc();
        $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
        $items = $all()->when($month, fn ($q) => $q->whereBetween('happened_on', ["{$month}-01", Carbon::parse("{$month}-01")->endOfMonth()->toDateString()]))
            ->when($main, fn ($q) => $q->where('source', 'own'))
            ->when($topic, fn ($q) => $q->where('topic', $topic))
            ->when($search, fn ($q) => $q->where($q->raw(DB::getDriverName() === 'pgsql' ? 'texts::text' : 'texts'), $like, '%'.addcslashes($search, '%_\\').'%'))
            ->orderByDesc('happened_on')->orderByRaw("CASE source WHEN 'own' THEN 0 WHEN 'pib' THEN 1 ELSE 2 END")->orderByDesc('id')->limit($limit)->get(['id', 'source', 'topic', 'happened_on', 'texts', 'url']);

        return [
            'items' => $items->map(function ($a) use ($lang) {
                $texts = json_decode($a->texts, true);

                return ['id' => $a->id, 'source' => $a->source, 'topic' => $a->topic, 'date' => substr((string) $a->happened_on, 0, 10), 'title' => $texts[$lang] ?? $texts['en'] ?? reset($texts), 'url' => $a->url];
            }),
            'months' => $months->map(fn ($n, $m) => ['month' => $m, 'count' => $n])->values(), 'checked_at' => Setting::get('affairs_checked'),
        ];
    }
}
