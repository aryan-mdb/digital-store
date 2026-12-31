<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Services\Study\CurrentAffairs;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Current affairs: own list, Wikipedia and the PIB feed. */
class StudyAffairsTest extends TestCase
{
    use RefreshDatabase;

    private const DAY = <<<'WIKI'
'''Armed conflicts and attacks'''
*Ten people are killed in an attack in [[India]]. [https://a.example (A)]
'''Business and economy'''
*[[Economy of India|India]] launches its first {{nowrap|hydrogen}} train in [[Haryana]].<ref>note</ref> [https://b.example (B)]
*A shop in Paris opens a new branch near the river. [https://c.example (C)]
'''Politics and elections'''
*[[Jane Doe]] is sworn in as president of [[Chile]] after the election. [https://d.example (D)]
*India signs a treaty with Chile without naming any source.
WIKI;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-31 10:00:00');
    }

    private function titles(array $query = []): array
    {
        return array_column($this->getJson('/api/affairs?'.http_build_query($query))->assertOk()->json('data.items'), 'title');
    }

    private static function feed(string ...$titles): string
    {
        $items = implode('', array_map(fn ($t, $i) => "<item><title>{$t}</title><link>https://www.pib.gov.in/PressReleasePage.aspx?PRID=".(100 + $i).'</link></item>', $titles, array_keys($titles)));

        return "<rss version=\"2.0\"><channel><title>PIB</title>{$items}</channel></rss>";
    }

    public function test_the_own_list_is_complete_in_three_languages(): void
    {
        foreach (require resource_path('study/affairs.php') as $a) {
            $this->assertCount(6, $a, $a[2]);
            $this->assertMatchesRegularExpression('/^202\d-\d\d-\d\d$/', $a[0]);
            $this->assertContains($a[1], CurrentAffairs::TOPICS);
            $this->assertMatchesRegularExpression('/^[^\x{0900}-\x{0A7F}]+$/u', $a[2]);
            $this->assertMatchesRegularExpression('/^[^\x{0A00}-\x{0A7F}]*\p{Devanagari}[^\x{0A00}-\x{0A7F}]*$/u', $a[3]);
            $this->assertMatchesRegularExpression('/^[^\x{0900}-\x{0963}]*\p{Gurmukhi}[^\x{0900}-\x{0963}]*$/u', $a[4]);
        }
    }

    public function test_a_day_page_keeps_what_exams_ask_and_follows_corrections(): void
    {
        $affairs = app(CurrentAffairs::class);
        $affairs->takePage('Portal:Current events/2026 December 20', self::DAY);
        $this->assertSame(['India launches its first hydrogen train in Haryana.', 'Jane Doe is sworn in as president of Chile after the election.'], collect($this->titles())->sort()->values()->all());
        $affairs->takePage('Portal:Current events/2026 December 20', str_replace('Haryana', 'Punjab', self::DAY));
        $this->assertCount(2, $this->titles());
        $this->assertSame(['India launches its first hydrogen train in Punjab.'], $this->titles(['search' => 'punjab']));
        $this->assertSame([], $this->titles(['search' => '%']));
    }

    public function test_the_year_page_is_read_and_an_event_of_our_own_list_is_not_repeated(): void
    {
        $affairs = app(CurrentAffairs::class);
        $affairs->takeOwn();
        $own = count($this->titles());
        $affairs->takePage('2026 in India', "==Events==\n*30 June – General [[Dhiraj Seth]] becomes the 31st Chief of the Army Staff.\n*2 July –\n**The [[Reserve Bank of India]] opens a new museum in Kolkata.\n*3 July – Five people are killed in a bus crash in Delhi.\n==Deaths==\n*4 July – Someone well known in the whole country, 80.\n");
        $this->assertCount($own + 1, $this->titles());
        $july = $this->getJson('/api/affairs?month=2026-07&topic=economy')->json('data.items');
        $this->assertSame(['2026-07-02', 'wiki'], [$july[0]['date'], $july[0]['source']]);
        $this->assertCount($own, $this->titles(['main' => 1]));
    }

    public function test_the_government_feed_is_read_in_the_readers_language(): void
    {
        $affairs = app(CurrentAffairs::class);
        $affairs->takeFeed('en', self::feed('Cabinet approves new scheme for rural roads', 'Prime Minister greets the nation on the scheme day', 'Minister eats lunch with old friends today'));
        $affairs->takeFeed('hi', self::feed('ignored', 'मंत्रिमंडल ने ग्रामीण सड़कों की नई योजना को मंजूरी दी'));
        $this->assertSame(['Cabinet approves new scheme for rural roads'], $this->titles());
        $this->assertSame(['Cabinet approves new scheme for rural roads'], $this->titles(['lang' => 'pa']));
        $this->assertSame(['मंत्रिमंडल ने ग्रामीण सड़कों की नई योजना को मंजूरी दी'], $this->titles(['lang' => 'hi']));
        $affairs->takeFeed('en', self::feed('Cabinet approves new national scheme for rural roads'));
        $this->assertSame(['Cabinet approves new national scheme for rural roads'], $this->titles());
    }

    public function test_the_year_is_there_even_when_no_source_answers(): void
    {
        Http::fake(['*' => Http::response('busy', 503)]);
        DB::table('current_affairs')->insert(['source' => 'pib', 'page' => 'pib en', 'lang' => 'en', 'topic' => 'national', 'happened_on' => '2025-11-01', 'texts' => '{"en":"Too old"}', 'url' => 'https://www.pib.gov.in', 'hash' => 'x']);
        app(CurrentAffairs::class)->refresh();
        $data = $this->getJson('/api/affairs?lang=pa')->assertOk()->json('data');
        $this->assertGreaterThan(180, count($data['items']));
        $this->assertGreaterThanOrEqual(12, count($data['months']));
        $this->assertNotContains('Too old', array_column($data['items'], 'title'));
        $this->assertNotNull(Setting::get('affairs_reached'));
    }

    public function test_new_days_are_fetched_and_the_day_reached_is_remembered(): void
    {
        Http::fake(['www.pib.gov.in/*' => Http::response(self::feed('India launches a national solar mission')), 'en.wikipedia.org/*' => Http::response(['query' => ['pages' => [['title' => 'Portal:Current events/2026 December 30', 'revisions' => [['slots' => ['main' => ['content' => self::DAY]]]]], ['title' => 'Portal:Current events/2026 December 31', 'missing' => true]]]])]);
        app(CurrentAffairs::class)->refresh();
        $this->assertSame('2026-12-31', Setting::get('affairs_reached'));
        $this->assertSame(['India launches a national solar mission'], $this->titles(['month' => '2026-12', 'search' => 'solar']));
        $this->assertCount(1, $this->titles(['search' => 'hydrogen']));
        $this->assertNotNull(Setting::get('affairs_checked'));
    }

    public function test_bad_filters_are_refused(): void
    {
        foreach (['month=2026-13', 'topic=x', 'limit=501', 'lang=fr'] as $bad) {
            $this->getJson("/api/affairs?{$bad}")->assertStatus(422);
        }
    }
}
