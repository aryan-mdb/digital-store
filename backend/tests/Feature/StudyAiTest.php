<?php

namespace Tests\Feature;

use Anthropic\Client;
use App\Models\AiDraft;
use App\Models\Category;
use App\Models\Question;
use App\Models\Setting;
use App\Models\User;
use App\Services\Ai\Claude;
use GuzzleHttp\Client as Http;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

/** The AI is played by recorded answers in the real wire format; no request leaves the computer. */
class StudyAiTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private array $asked = [];

    protected function setUp(): void
    {
        parent::setUp();
        Process::fake(['*' => Process::result(exitCode: 22)]);
        $this->admin = User::factory()->create(['role' => 'admin']);
        Setting::setSecret('ai_key', 'sk-ant-test');
    }

    private static function reply(array $json, string $stop = 'end_turn'): Response
    {
        $events = [
            ['type' => 'message_start', 'message' => ['id' => 'msg_1', 'type' => 'message', 'role' => 'assistant', 'model' => 'claude-opus-5-6', 'content' => [], 'stop_reason' => null, 'stop_sequence' => null, 'usage' => ['input_tokens' => 1, 'output_tokens' => 1]]],
            ['type' => 'content_block_start', 'index' => 0, 'content_block' => ['type' => 'text', 'text' => '', 'citations' => null]],
            ['type' => 'content_block_delta', 'index' => 0, 'delta' => ['type' => 'text_delta', 'text' => json_encode($json)]],
            ['type' => 'content_block_stop', 'index' => 0],
            ['type' => 'message_delta', 'delta' => ['stop_reason' => $stop, 'stop_sequence' => null], 'usage' => ['output_tokens' => 5]],
            ['type' => 'message_stop'],
        ];

        return new Response(200, ['Content-Type' => 'text/event-stream'], implode('', array_map(fn ($e) => "event: {$e['type']}\ndata: ".json_encode($e)."\n\n", $events)));
    }

    private function ai(Response|\Closure ...$replies): void
    {
        $stack = HandlerStack::create(new MockHandler($replies));
        $stack->push(Middleware::history($this->asked));
        $this->app->instance(Claude::class, new class(new Http(['handler' => $stack, 'http_errors' => false])) extends Claude
        {
            public function __construct(private Http $http)
            {
            }

            protected function client(string $key): Client
            {
                return new Client(apiKey: $key, requestOptions: ['transporter' => $this->http, 'streamingTransporter' => $this->http, 'maxRetries' => 0]);
            }
        });
    }

    private static function w(string $text): array
    {
        return ['en' => $text, 'hi' => "हिंदी {$text}", 'pa' => "ਪੰਜਾਬੀ {$text}"];
    }

    private static function question(string $text, int $answer): array
    {
        return ['topic' => 'Rivers', 'question' => self::w($text), 'options' => array_map(self::w(...), ["{$text} A", "{$text} B", "{$text} C", "{$text} D"]), 'answer' => $answer, 'explanation' => self::w("Because {$text}")];
    }

    public function test_questions_are_checked_twice_reviewed_and_saved_in_three_languages(): void
    {
        $exam = Category::factory()->create(['name' => 'Punjab Exams']);
        $body = ['category_id' => $exam->id, 'subject' => 'Geography', 'topic' => 'Rivers', 'difficulty' => 'easy', 'count' => 3];
        $this->actingAs(User::factory()->create())->postJson('/api/admin/ai/questions', $body)->assertStatus(403);

        // The options are shuffled, so the second reading looks its answers up in the question sheet it was given.
        $three = [self::question('Q1', 0), self::question('Q2', 2), self::question('Q3', 1)];
        $wanted = [1 => 'Q1 A', 2 => 'Q2 C', 3 => 'Q3 D']; // it disagrees about the third
        $solver = function ($request) use ($wanted) {
            $sheet = json_decode((string) $request->getBody(), true)['messages'][0]['content'];
            $sheet = is_string($sheet) ? $sheet : $sheet[0]['text'];
            preg_match_all('/(\d)\) (Q\d [A-D])/', $sheet, $m, PREG_SET_ORDER);
            $at = array_column($m, 1, 2);

            return self::reply(['answers' => array_map(fn ($n) => ['number' => $n, 'answer' => (int) $at[$wanted[$n]]], [1, 2, 3])]);
        };
        $this->ai(self::reply(['questions' => $three]), $solver);

        $id = $this->actingAs($this->admin)->postJson('/api/admin/ai/questions', $body)->assertStatus(202)->json('data.id');
        $sent = json_decode((string) $this->asked[0]['request']->getBody(), true);
        $this->assertSame(['claude-opus-5-6', true, 'default', 'json_schema'], [$sent['model'], $sent['stream'], $sent['fallbacks'], $sent['output_config']['format']['type']]);
        $this->assertSame('server-side-fallback-2026-07-01', $this->asked[0]['request']->getHeaderLine('anthropic-beta'));

        $draft = $this->getJson("/api/admin/ai/drafts/{$id}")->assertOk()->assertJsonPath('data.error', null)->assertJsonPath('data.status', 'ready')->assertJsonPath('data.output.dropped', 1)->json('data');
        $this->assertCount(2, $draft['output']['questions']);
        $this->assertSame(0, Question::where('subject', 'Geography')->count());

        $this->postJson("/api/admin/ai/drafts/{$id}/publish", ['only' => [1]])->assertOk()->assertJsonPath('data.saved', 1);
        $this->postJson("/api/admin/ai/drafts/{$id}/publish")->assertStatus(422);
        $q = Question::where('subject', 'Geography')->sole();
        $this->assertSame('Q2 C', collect($q->options)->firstWhere('key', $q->correct[0])['text']);
        $this->assertSame('हिंदी Q2 C', $q->translations['hi']['options'][$q->correct[0]]);
        $this->assertTrue($q->in_daily_pool);
    }

    public function test_lesson_becomes_a_page_and_a_pdf_in_each_language(): void
    {
        $slide = ['emoji' => '🌊', 'heading' => self::w('Five rivers'), 'lines' => [self::w('Punjab means five waters.')], 'examples' => [self::w('Satluj')], 'remember' => self::w('Five')];
        $this->ai(self::reply(['title' => self::w('Rivers of Punjab'), 'slides' => [$slide, $slide, $slide], 'quiz' => [['question' => self::w('How many?'), 'options' => array_map(self::w(...), ['3', '4', '5', '6']), 'answer' => 2, 'why' => self::w('Five')]]]));
        $id = $this->actingAs($this->admin)->postJson('/api/admin/ai/lessons', ['topic' => 'Rivers of Punjab', 'subject' => 'Geography', 'level' => 1])->assertStatus(202)->json('data.id');
        $slug = $this->postJson("/api/admin/ai/drafts/{$id}/publish")->assertOk()->json('data.lesson');

        $this->getJson('/api/lessons')->assertJsonPath('data.0.title.2', 'ਪੰਜਾਬੀ Rivers of Punjab');
        $this->getJson("/api/lessons/{$slug}")->assertOk()->assertJsonPath('data.slides.0.h.1', 'हिंदी Five rivers')->assertJsonPath('data.quiz.0.2', 2);
        foreach (['en', 'hi', 'pa'] as $lang) {
            $pdf = $this->get("/api/lessons/{$slug}/pdf?lang={$lang}")->assertOk()->assertHeader('Content-Type', 'application/pdf')->getContent();
            $this->assertStringStartsWith('%PDF', $pdf);
        }
        $this->deleteJson('/api/admin/lessons/'.$this->getJson('/api/lessons')->json('data.0.id'))->assertOk();
        $this->getJson("/api/lessons/{$slug}")->assertStatus(404);
    }

    public function test_problems_are_explained_and_nothing_is_added(): void
    {
        $ask = fn () => $this->actingAs($this->admin)->postJson('/api/admin/ai/lessons', ['topic' => 'Anything', 'subject' => 'GK', 'level' => 2])->json('data.id');
        $this->ai(self::reply([], 'refusal'), self::reply([], 'max_tokens'), new Response(401, ['Content-Type' => 'application/json'], '{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}'));
        foreach (['did not want', 'too long', 'was not accepted'] as $words) {
            $draft = AiDraft::find($ask());
            $this->assertSame('failed', $draft->status);
            $this->assertStringContainsString($words, $draft->error);
        }
        Setting::where('key', 'ai_key')->delete();
        $this->postJson('/api/admin/ai/lessons', ['topic' => 'Anything', 'subject' => 'GK', 'level' => 2])->assertStatus(422)->assertJsonPath('message', 'Add your AI key first.');
    }

    public function test_a_key_is_checked_before_it_is_saved(): void
    {
        $this->ai(new Response(401, ['Content-Type' => 'application/json'], '{"type":"error","error":{"type":"authentication_error","message":"no"}}'), new Response(200, ['Content-Type' => 'application/json'], '{"id":"claude-opus-5-6","type":"model","display_name":"Claude Opus 5.6","created_at":"2026-10-01T00:00:00Z"}'));
        $this->actingAs($this->admin)->putJson('/api/admin/connections/ai', ['key' => 'sk-ant-wrong'])->assertStatus(422);
        $this->assertSame('sk-ant-test', Setting::secret('ai_key'));
        $res = $this->putJson('/api/admin/connections/ai', ['key' => 'sk-ant-right'])->assertOk()->assertJsonPath('data.ai.connected', true);
        $this->assertStringNotContainsString('sk-ant', $res->getContent());
        $this->assertSame('sk-ant-right', Setting::secret('ai_key'));
    }

    public function test_without_a_key_the_site_makes_questions_and_reads_a_chat_answer(): void
    {
        Setting::where('key', 'ai_key')->delete();
        $exam = Category::factory()->create();
        $this->actingAs(User::factory()->create())->postJson('/api/admin/ai/make', ['subject' => 'General Knowledge', 'count' => 3])->assertStatus(403);
        $this->actingAs($this->admin)->getJson('/api/admin/ai')->assertJsonPath('data.ready', false)->assertJsonCount(5, 'data.makes');

        foreach (['General Knowledge', 'Numerical Ability'] as $subject) {
            $id = $this->postJson('/api/admin/ai/make', ['category_id' => $exam->id, 'subject' => $subject, 'count' => 5])->assertStatus(201)->json('data.id');
            $this->assertSame(0, Question::where('category_id', $exam->id)->where('subject', $subject)->count());
            $this->postJson("/api/admin/ai/drafts/{$id}/publish")->assertOk()->assertJsonPath('data.saved', 5);
            $this->assertSame(['AB Study Hub practice'], Question::where('category_id', $exam->id)->where('subject', $subject)->distinct()->pluck('source')->all());
        }

        $ask = ['kind' => 'questions', 'subject' => 'Geography', 'topic' => 'Rivers', 'difficulty' => 'easy', 'count' => 3];
        $text = $this->postJson('/api/admin/ai/chat-request', $ask)->assertOk()->json('data.text');
        $this->assertStringContainsString('Topic: Rivers', $text);
        $send = fn (string $answer, array $in = []) => $this->postJson('/api/admin/ai/chat-answer', [...$ask, ...$in, 'answer' => $answer]);
        $json = json_encode(['questions' => [self::question('Q1', 0), self::question('Q2', 2), ['options' => []] + self::question('Q3', 1)]]);
        $send('Sorry, I cannot.')->assertStatus(422);
        $send(substr($json, 0, -40))->assertStatus(422);
        $send('{"questions":[{"options":["a","b","c","d"],"answer":1}]}')->assertStatus(422);
        $send('{"questions":"none"}')->assertStatus(422);
        $id = $send("Here you go:\n```json\n{$json}\n```\nAnything else?")->assertStatus(201)->json('data.id');
        $this->getJson("/api/admin/ai/drafts/{$id}")->assertJsonCount(2, 'data.output.questions')->assertJsonPath('data.output.dropped', 1);
        $this->postJson("/api/admin/ai/drafts/{$id}/publish")->assertOk();
        $q = Question::where('body', 'Q2')->sole();
        $this->assertSame('Q2 C', collect($q->options)->firstWhere('key', $q->correct[0])['text']);

        $slide = ['emoji' => '🌊', 'heading' => self::w('Five rivers'), 'lines' => [self::w('Water.')], 'examples' => [self::w('Satluj')], 'remember' => self::w('Five')];
        $lesson = ['title' => self::w('Rivers'), 'slides' => [$slide, $slide, $slide], 'quiz' => [['question' => self::w('How many?'), 'options' => array_map(self::w(...), ['3', '4', '5', '6']), 'answer' => 2, 'why' => self::w('Five')]]];
        $about = ['kind' => 'lesson', 'topic' => 'Rivers', 'level' => 1];
        $this->postJson('/api/admin/ai/chat-request', [...$ask, ...$about])->assertOk();
        $send(json_encode(['title' => 'x'] + $lesson), $about)->assertStatus(422);
        $id = $send(json_encode($lesson), $about)->assertStatus(201)->json('data.id');
        $slug = $this->postJson("/api/admin/ai/drafts/{$id}/publish")->assertOk()->json('data.lesson');
        $this->getJson("/api/lessons/{$slug}")->assertOk()->assertJsonPath('data.quiz.0.2', 2);
    }

    public function test_every_fact_makes_a_sound_question_once(): void
    {
        $maker = new \App\Services\Study\QuestionMaker();
        foreach (['General Knowledge' => 228, 'Punjab History and Culture' => 104, 'Computer (ICT)' => 74] as $subject => $total) {
            $all = $maker->fresh($subject, 999, null);
            $this->assertCount($total, $all);
            $this->assertCount($total, array_unique(array_column($all, 'body')));
            foreach ($all as $q) {
                $this->assertCount(4, array_unique(array_column($q['options'], 'text')), $q['body']);
                $this->assertStringNotContainsString('{x}', $q['body']);
                foreach (['hi', 'pa'] as $lang) {
                    $this->assertCount(4, array_unique($q['translations'][$lang]['options']), $q['body']);
                }
            }
        }
        $maker->create('Computer (ICT)', 70, null);
        $this->assertSame(4, $maker->factsLeft('Computer (ICT)', null));
        $this->assertCount(4, $maker->fresh('Computer (ICT)', 10, null));
    }
}
