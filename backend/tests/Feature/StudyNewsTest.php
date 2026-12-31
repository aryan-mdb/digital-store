<?php

namespace Tests\Feature;

use App\Jobs\AnnounceUpdates;
use App\Jobs\DeliverNotification;
use App\Jobs\RefreshBoard;
use App\Jobs\SendMorningEmails;
use App\Models\PushSubscription;
use App\Models\Setting;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\Notify\PushSender;
use App\Services\Study\Notifier;
use App\Services\Study\OfficialUpdates;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Minishlink\WebPush\WebPush;
use Tests\TestCase;

/** Exam news, phone notifications and email. */
class StudyNewsTest extends TestCase
{
    use RefreshDatabase;

    private const PHONE = ['endpoint' => 'https://fcm.googleapis.com/fcm/send/abc', 'keys' => ['p256dh' => 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', 'auth' => 'tBHItJI5svbpez7KI4CCXg']];

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-30 10:00:00');
    }

    private function board(string $board, string $page): void
    {
        Process::fake(['*' => Process::result($page)]);
        app(OfficialUpdates::class)->refresh($board, true);
        $this->travel(3)->hours();
    }

    private static function link(string $title, string $url): string
    {
        return "<a href=\"{$url}\">{$title}</a>";
    }

    public function test_board_pages_become_dated_updates_of_the_right_kind(): void
    {
        $pdf = 'https://sssb.punjab.gov.in/wp-content/uploads/2026/12/';
        $this->board('PSSSB', self::link('Provisional Answer Key for the written Exam 20.12.2026 for the post of JE', "{$pdf}key.pdf")
            .self::link('Public Notice regarding written exam for the post Junior Engineer (Mechanical)', "{$pdf}Public-Notice-dated-24.12.2026-JE.pdf")
            .self::link('Written examination for Clerk will be held on 17.01.2027', "{$pdf}clerk.pdf")
            .self::link('Result for the post of Matron (Advertisement No 08 of 2026)', "{$pdf}matron.pdf")
            .self::link('Syllabus from long ago for a post', 'https://sssb.punjab.gov.in/wp-content/uploads/2024/01/old.pdf')
            .self::link('Answer key for a post on another website', 'https://evil.test/key.pdf').self::link('Answer key with a script inside', 'javascript:alert(1)//.pdf'));
        $this->board('PPSC', self::link('FINAL RESULT FOR 101 POSTS OF OFFICER GROUP-A IN PUNJAB UPLOADED ON 11-12-2026', '/index.aspx?page=2811&amp;tabid=10&amp;tablinkid=6850').self::link('PUNJAB SERVICE RULES OF LONG AGO', '/index.aspx?page=1&amp;tabid=3&amp;tablinkid=1'));
        $this->board('PSEB', self::link('Date sheet for Class 10th practical examinations', 'https://static.pseb.ac.in/uploads/1797578428_x.pdf').self::link('Regarding School Performing Art Conference 2026', 'https://static.pseb.ac.in/uploads/1797578429_y.pdf'));
        $this->board('CBSE', self::link('Class XII Sample Papers for practice (2.27 MB)', 'documents/Sample_24122026.pdf'));
        $this->board('SSC', json_encode(['data' => [['headline' => "\u{200B}Marks &amp; Final Answer Key(s) of <b>Paper-I</b>", 'createdAt' => '2026-12-28T12:04:01.082Z', 'attachments' => [['path' => 'uploads\\masterData\\NoticeBoards\\A_1.pdf']]], ['headline' => 'A notice with a strange path', 'createdAt' => '2026-12-28T12:04:01.082Z', 'attachments' => [['path' => '..\\..\\x.pdf']]]]]));
        $this->board('UPSC', '<a href="/active-examinations/cds-1/" aria-label="View details for CDS (I), 2027"><span>View Exam Details</span><h3>CDS (I), 2027</h3><span>Date of Commencement of Examination</span><span>11 Apr 2027</span><span>Last date for submission of Application</span><span>5 Jan 2027, 06:00 PM</span></a>');

        $data = $this->getJson('/api/updates')->assertOk()->json('data');
        $all = collect($data['items'])->keyBy('title');
        $this->assertCount(8, $all);
        $this->assertSame('answer_key', $all['Provisional Answer Key for the written Exam 20.12.2026 for the post of JE']['kind']);
        $this->assertNull($all['Provisional Answer Key for the written Exam 20.12.2026 for the post of JE']['event_on']);
        $this->assertSame(['exam_date', '2026-12-24'], [$all['Public Notice regarding written exam for the post Junior Engineer (Mechanical)']['kind'], $all['Public Notice regarding written exam for the post Junior Engineer (Mechanical)']['published_on']]);
        $this->assertSame(['result', '2026-12-11', 'https://ppsc.gov.in/'], array_values(collect($all['Final result for 101 posts of officer Group-A in Punjab'])->only('kind', 'published_on', 'url')->sortKeysUsing(fn ($a, $b) => array_search($a, ['kind', 'published_on', 'url']) <=> array_search($b, ['kind', 'published_on', 'url']))->all()));
        $this->assertSame('2026-12-18', $all['Date sheet for Class 10th practical examinations']['published_on']);
        $this->assertSame(['syllabus', 'https://www.cbse.gov.in/cbsenew/documents/Sample_24122026.pdf'], [$all['Class XII Sample Papers for practice']['kind'], $all['Class XII Sample Papers for practice']['url']]);
        $this->assertSame(['answer_key', 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/A_1.pdf'], [$all['Marks & Final Answer Key(s) of Paper-I']['kind'], $all['Marks & Final Answer Key(s) of Paper-I']['url']]);

        // Papers to come, soonest first, with the last day to apply.
        $this->assertSame([['PSSSB', '2027-01-17', null], ['UPSC', '2027-04-11', '2027-01-05']], array_map(fn ($e) => [$e['board'], $e['event_on'], $e['apply_by']], $data['exams']));
        $this->assertCount(2, $this->getJson('/api/updates?kind=result')->json('data.items'));
        $this->assertCount(1, $this->getJson('/api/updates?board=CBSE')->json('data.items'));
        $this->getJson('/api/updates?board=nobody')->assertStatus(422);

        // A moved exam is corrected, not listed twice.
        $this->board('UPSC', '<a href="/active-examinations/cds-1/" aria-label="View details for CDS (I), 2027">Date of Commencement of Examination 18 Apr 2027</a>');
        $this->assertSame(['2027-01-17', '2027-04-18'], array_column($this->getJson('/api/updates')->json('data.exams'), 'event_on'));
    }

    public function test_only_news_is_announced_and_each_board_is_read_every_two_hours(): void
    {
        Queue::fake([AnnounceUpdates::class]);
        $old = self::link('Result for the post of Matron', 'https://sssb.punjab.gov.in/a.pdf');
        $this->board('PSSSB', $old);
        Queue::assertNothingPushed(); // history, not news
        $this->board('PSSSB', self::link('Answer Key for the post of Clerk', 'https://sssb.punjab.gov.in/b.pdf').self::link('Notice about the office lift', 'https://sssb.punjab.gov.in/c.pdf').$old);
        Queue::assertPushed(AnnounceUpdates::class, 1);

        Process::fake(['*' => Process::result($old)]);
        app(OfficialUpdates::class)->refresh('PSSSB');
        app(OfficialUpdates::class)->refresh('PSSSB');
        Process::assertRanTimes(fn () => true, 3); // the two above and one of these
        $this->artisan('study:tick')->assertSuccessful();
    }

    /** @param list<Response> $answers */
    private function phones(array $answers, array &$sent): void
    {
        $stack = HandlerStack::create(new MockHandler($answers));
        $stack->push(Middleware::history($sent));
        $this->app->instance(PushSender::class, new class(new Client(['handler' => $stack, 'http_errors' => false])) extends PushSender
        {
            public function __construct(private Client $http)
            {
            }

            protected function client(string $urgency): WebPush
            {
                return new WebPush(['VAPID' => ['subject' => 'https://site.test', ...$this->keys()]], ['urgency' => $urgency], $this->http);
            }
        });
    }

    public function test_messages_reach_the_phone_of_the_right_person(): void
    {
        [$asha, $ravi] = User::factory(2)->create()->all();
        $key = $this->getJson('/api/push/key')->assertOk()->json('data.key');
        $this->assertSame($key, $this->getJson('/api/push/key')->json('data.key'));
        $this->assertStringNotContainsString((string) Setting::secret('push_private_key'), (string) Setting::get('push_private_key'));

        $this->postJson('/api/push/subscribe', ['endpoint' => 'https://internal.test/hook'] + self::PHONE)->assertStatus(422);
        $this->postJson('/api/push/subscribe', ['endpoint' => 'https://fcm.googleapis.com.evil.test/x'] + self::PHONE)->assertStatus(422);
        $this->postJson('/api/push/subscribe', self::PHONE)->assertCreated();
        $this->actingAs($ravi)->postJson('/api/push/subscribe', self::PHONE)->assertCreated();
        $this->assertSame([[$ravi->id, true]], PushSubscription::get()->map(fn ($d) => [$d->user_id, $d->exam_updates])->all());

        $sent = [];
        $this->phones([new Response(201), new Response(201), new Response(410)], $sent);
        $chat = $this->actingAs($asha)->postJson('/api/conversations', ['user_id' => $ravi->id])->assertOk()->json('data.id');
        $this->postJson("/api/conversations/{$chat}/messages", ['body' => 'Hello'])->assertCreated();
        $this->assertCount(2, $sent);
        $this->assertSame('high', $sent[1]['request']->getHeaderLine('Urgency'));
        $this->assertStringNotContainsString('Hello', (string) $sent[1]['request']->getBody()); // encrypted for the phone
        $this->actingAs($ravi)->getJson('/api/notifications')->assertJsonPath('data.unread', 1)->assertJsonPath('data.chats', 1)->assertJsonPath('data.cart', 0);

        // Switched off in the browser: the address is forgotten.
        $this->actingAs($asha)->postJson("/api/conversations/{$chat}/messages", ['body' => 'Again']);
        $this->actingAs($ravi)->postJson("/api/conversations/{$chat}/respond", ['accept' => true])->assertOk();
        $this->actingAs($asha)->postJson("/api/conversations/{$chat}/messages", ['body' => 'Again'])->assertCreated();
        $this->assertSame(0, PushSubscription::count());
    }

    public function test_email_goes_to_people_who_are_away_and_want_it(): void
    {
        $away = User::factory()->create(['last_seen_at' => now()->subHour()]);
        $here = User::factory()->create(['last_seen_at' => now()]);
        $silent = User::factory()->create(['last_seen_at' => null]);
        StudentProfile::create(['user_id' => $silent->id, 'notification_prefs' => ['email' => false]]);
        $box = fn () => collect(app('mail.manager')->mailer('array')->getSymfonyTransport()->messages())->map(fn ($m) => $m->getOriginalMessage()->getTo()[0]->getAddress())->all();
        foreach ([$away, $here, $silent] as $u) {
            app(Notifier::class)->send($u, 'message', 'Message from Asha', 'Hello <b>there</b>', '/dashboard/messages/1', 'chat:1');
        }
        app(Notifier::class)->send($away, 'message', 'Message from Asha', 'One more', '/dashboard/messages/1', 'chat:1'); // same chat, same hour
        $this->assertSame([$away->email], $box());
        $mail = app('mail.manager')->mailer('array')->getSymfonyTransport()->messages()[0]->getOriginalMessage();
        $this->assertStringContainsString('Hello &lt;b&gt;there', $mail->getHtmlBody());
        $this->assertStringContainsString('/dashboard/messages/1', $mail->getTextBody());

        // The contact form and reports reach the owner.
        $admin = User::factory()->create(['role' => 'admin', 'last_seen_at' => null]);
        $this->postJson('/api/contact', ['name' => 'Ravi', 'email' => 'r@x.test', 'subject' => 'Help', 'body' => 'Hi'])->assertCreated();
        $this->assertSame([$away->email, $admin->email], $box());
        $this->assertSame('Message from Ravi', DB::table('user_notifications')->where('user_id', $admin->id)->value('title'));
    }

    public function test_exam_news_reaches_students_in_their_language_and_visitors_who_asked(): void
    {
        $student = User::factory()->create(['last_seen_at' => now()]);
        StudentProfile::create(['user_id' => $student->id, 'language' => 'pa', 'notification_prefs' => ['email_updates' => true]]);
        $no = User::factory()->create(['last_seen_at' => now()]);
        StudentProfile::create(['user_id' => $no->id, 'notification_prefs' => ['updates' => false]]);
        $this->postJson('/api/push/subscribe', self::PHONE)->assertCreated();
        $sent = [];
        $this->phones([new Response(201)], $sent);
        $this->board('SSC', json_encode(['data' => [['headline' => 'An older notice of theirs', 'createdAt' => '2026-12-20T12:00:00Z', 'attachments' => [['path' => 'uploads\\a.pdf']]]]]));
        $this->board('SSC', json_encode(['data' => [['headline' => 'Final Result of CGL 2026', 'createdAt' => '2026-12-30T12:00:00Z', 'attachments' => [['path' => 'uploads\\b.pdf']]]]]));
        $this->assertCount(1, $sent);
        $this->assertSame([[$student->id, 'SSC: ਨਤੀਜਾ', '/updates?board=SSC']], DB::table('user_notifications')->get()->map(fn ($n) => [$n->user_id, $n->title, $n->link])->all());

        SendMorningEmails::dispatchSync();
        $mails = app('mail.manager')->mailer('array')->getSymfonyTransport()->messages();
        $this->assertCount(1, $mails);
        $this->assertStringContainsString('Final Result of CGL 2026', $mails[0]->getOriginalMessage()->getTextBody());
    }

    public function test_only_admins_can_connect_email_and_the_key_is_never_shown(): void
    {
        $this->actingAs(User::factory()->create())->getJson('/api/admin/connections')->assertStatus(403);
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->putJson('/api/admin/connections/mail', ['key' => 'xsmtpsib-1', 'from' => 'a@b.test'])->assertStatus(422);
        Setting::setSecret('mail_key', 'xkeysib-secret');
        Setting::set('mail_from', 'hello@site.test');
        $res = $this->getJson('/api/admin/connections')->assertOk()->assertJsonPath('data.mail.connected', true)->assertJsonPath('data.mail.from', 'hello@site.test');
        $this->assertStringNotContainsString('xkeysib', $res->getContent());
        $this->deleteJson('/api/admin/connections/mail')->assertOk()->assertJsonPath('data.mail.connected', false);
        $this->artisan('study:tick')->assertSuccessful();
    }

    public function test_railway_notices_name_the_exam_and_show_the_next_paper(): void
    {
        $row = fn ($cen, $what, $date) => "<li><a href=\"/getdata?loc=chandigarh&cenum={$cen}&category={$what}\"><Strong>({$cen})\n &nbsp;&nbsp; </Strong>{$what} <span>({$date})</span></a></li>";
        $page = $row('06/2026', 'Mock Test Link', '12-12-2026').$row('07/2026', 'E-Call Letters', '29-12-2026').$row('07/2026', 'E-Call Letters', '30-12-2026').$row('99/2026', 'Exam Results', '28-12-2026').'<a href="/x">(07/2026) Something else (30-12-2026)</a>';
        $this->board('Railway RRB', $page);
        $data = $this->getJson('/api/updates?board=Railway%20RRB')->assertOk()->json('data');
        $this->assertSame(['Railway NTPC Undergraduate (CEN 07/2026): Admit card (e-call letter)', 'Railway NTPC Undergraduate (CEN 07/2026): Admit card (e-call letter)', 'Railway (CEN 99/2026): Result', 'Railway NTPC Graduate (CEN 06/2026): Official mock test'], array_column($data['items'], 'title'));
        $this->assertSame('admit_card', $data['items'][0]['kind']);
        // Railway refuses single notices to visitors from elsewhere, so people go to its list and are told what to look for.
        $this->assertSame(['https://rrb.indianrailways.gov.in/chandigarh'], array_values(array_unique([...array_column($data['items'], 'url'), ...array_column($data['exams'], 'url')])));
        $this->assertSame(['(07/2026) E-Call Letters (30-12-2026)', '(06/2026)'], [$data['items'][0]['find'], $data['exams'][0]['find']]);
        $this->assertSame(['2026-12-30', '2027-01-02'], array_column($data['exams'], 'event_on'));

        $this->travelTo('2027-01-05 10:00:00');
        $this->board('Railway RRB', $page);
        $this->assertSame(['2027-01-05'], array_column($this->getJson('/api/updates?board=Railway%20RRB')->json('data.exams'), 'event_on'));

        // A newer schedule means the days copied by hand may be wrong.
        $this->travelTo('2027-01-06 10:00:00');
        $this->board('Railway RRB', $page.$row('07/2026', 'Exam Schedule', '06-01-2027'));
        $this->assertSame([], $this->getJson('/api/updates?board=Railway%20RRB')->json('data.exams'));
    }

    public function test_a_page_is_taken_only_with_the_right_signature(): void
    {
        $this->travelBack();
        $options = ['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1'];
        [$key, $other] = [openssl_pkey_new($options), openssl_pkey_new($options)];
        config(['services.boards.public_key' => preg_replace('/-----.*?-----|\s/', '', openssl_pkey_get_details($key)['key'])]);
        $page = self::link('Answer Key for the post of Clerk', 'https://sssb.punjab.gov.in/b.pdf').self::link('Answer key from elsewhere on the web', 'https://evil.test/b.pdf');
        $send = function ($key, string $board, string $body, ?int $time = null, ?string $signedBody = null) {
            $time ??= time();
            openssl_sign("{$board}\n{$time}\n".hash('sha256', $signedBody ?? $body), $signature, $key, OPENSSL_ALGO_SHA256);

            return $this->call('POST', "/api/boards/{$board}", [], [], [], ['HTTP_X_TIME' => $time, 'HTTP_X_SIGNATURE' => base64_encode($signature), 'HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'text/plain'], $body);
        };
        $this->assertContains('PSSSB', array_column($this->getJson('/api/boards')->json('data'), 'name'));
        $send($other, 'PSSSB', $page)->assertForbidden();
        $send($key, 'PSSSB', $page, null, 'something else')->assertForbidden();
        $send($key, 'PSSSB', $page, time() - 900)->assertForbidden();
        $send($key, 'nobody', $page)->assertForbidden();
        $this->postJson('/api/boards/PSSSB')->assertForbidden();
        $this->assertDatabaseCount('official_updates', 0);

        $send($key, 'PSSSB', $page)->assertOk();
        $this->assertSame(['https://sssb.punjab.gov.in/b.pdf'], DB::table('official_updates')->pluck('url')->all());
        $this->assertNotContains('PSSSB', array_column($this->getJson('/api/boards')->json('data'), 'name'));
        $this->assertSame([['https://sssb.punjab.gov.in/b.pdf', null]], array_map(fn ($u) => [$u['url'], $u['find']], $this->getJson('/api/updates?board=PSSSB')->json('data.items')));
        $send($key, 'PPSC', self::link('Result for the post of Clerk', 'https://ppsc.gov.in/index.aspx?page=1&tabid=10&tablinkid=2'))->assertOk();
        $this->getJson('/api/updates?board=PPSC')->assertJsonPath('data.items.0.url', 'https://ppsc.gov.in/')->assertJsonPath('data.items.0.find', 'Result for the post of Clerk');
        $send($key, 'PPSC', '<p>Closed for repairs</p>')->assertStatus(422);
    }
}
