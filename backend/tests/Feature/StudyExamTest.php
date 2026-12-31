<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Order;
use App\Models\Question;
use App\Models\Product;
use App\Models\Role;
use App\Models\User;
use App\Services\Study\ExamEngine;
use App\Services\Study\OfficialUpdates;
use App\Services\Study\QuestionMaker;
use Database\Seeders\StudyHubSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StudyExamTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $student;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->student = User::factory()->create();
        $this->seed(StudyHubSeeder::class);
    }

    private function start(string $slug): array
    {
        $id = $this->actingAs($this->student)->postJson('/api/exams/'.Exam::where('slug', $slug)->value('id').'/start')->assertOk()->json('data.attempt_id');

        return $this->getJson("/api/attempts/{$id}")->assertOk()->json('data');
    }

    private function answer(int $attempt, int $question, ?array $answer)
    {
        return $this->putJson("/api/attempts/{$attempt}/answer", ['question_id' => $question, 'answer' => $answer, 'marked' => false, 'seconds' => 4]);
    }

    public function test_paper_hides_answers_and_scoring_uses_negative_marks(): void
    {
        $paper = $this->start('ssc-foundation-mock-1');
        $this->assertStringNotContainsString('explanation', json_encode($paper));
        $this->assertArrayNotHasKey('correct', $paper['questions'][0]);

        $choice = collect($paper['questions'])->where('type', 'single')->values();
        foreach ([0, 1, 2] as $i) {
            $this->answer($paper['id'], $choice[$i]['id'], Question::find($choice[$i]['id'])->correct)->assertOk();
        }
        $wrong = collect(['A', 'B', 'C', 'D'])->diff(Question::find($choice[3]['id'])->correct)->first();
        $this->answer($paper['id'], $choice[3]['id'], [$wrong])->assertOk();
        $this->postJson("/api/attempts/{$paper['id']}/submit")->assertOk();

        $done = $this->getJson("/api/attempts/{$paper['id']}")->json('data');
        $this->assertEquals(5.5, $done['result']['score']); // 3 × 2 − 0.5
        $this->assertSame([3, 1], [$done['result']['correct'], $done['result']['wrong']]);
        $this->assertSame(count($paper['questions']) - 4, $done['result']['skipped']);
        $this->assertNull($done['result']['percentile']);
        $this->assertNotEmpty($done['questions'][0]['explanation']);
        $this->answer($paper['id'], $choice[4]['id'], ['A'])->assertStatus(422);
        $this->assertDatabaseHas('xp_events', ['user_id' => $this->student->id, 'reason' => 'exam', 'points' => 13]);
        $this->getJson('/api/leaderboard')->assertJsonPath('data.me.rank', 1);
    }

    public function test_time_out_submits_and_ignores_late_answers(): void
    {
        $paper = $this->start('punjab-gk-quick-test');
        [$first, $second] = $paper['questions'];
        $this->answer($paper['id'], $first['id'], Question::find($first['id'])->correct)->assertOk();
        $this->travel(6)->minutes();
        $this->answer($paper['id'], $second['id'], Question::find($second['id'])->correct)->assertStatus(422);
        $attempt = ExamAttempt::find($paper['id']);
        $this->assertSame('submitted', $attempt->status);
        $this->assertEquals(1, $attempt->score);
        $this->assertEquals(300, $attempt->started_at->diffInSeconds($attempt->submitted_at));
    }

    public function test_attempts_are_private_and_resume(): void
    {
        $paper = $this->start('punjab-gk-quick-test');
        $this->assertSame($paper['id'], $this->start('punjab-gk-quick-test')['id']);
        $this->answer($paper['id'], Question::where('subject', 'Physics')->value('id'), ['A'])->assertStatus(422);
        $this->actingAs(User::factory()->create())->getJson("/api/attempts/{$paper['id']}")->assertStatus(404);
        $this->answer($paper['id'], $paper['questions'][0]['id'], ['A'])->assertStatus(404);
        $this->postJson("/api/attempts/{$paper['id']}/submit")->assertStatus(404);
    }

    public function test_paid_test_needs_the_series_or_bundle(): void
    {
        $exam = Exam::where('slug', 'ssc-full-mock-2')->first();
        $this->actingAs($this->student)->postJson("/api/exams/{$exam->id}/start")->assertStatus(422);
        $order = Order::create(['user_id' => $this->student->id, 'order_number' => 'T1', 'total_amount' => 329, 'currency' => 'INR', 'status' => 'completed', 'payment_status' => 'paid']);
        $order->items()->create(['product_id' => \App\Models\Product::where('slug', 'ssc-complete-pack')->value('id'), 'price' => 329]);
        $this->postJson("/api/exams/{$exam->id}/start")->assertOk();
    }

    public function test_answer_checking_by_type(): void
    {
        $engine = app(ExamEngine::class);
        $q = fn ($type, $correct, $tolerance = 0) => new Question(['type' => $type, 'correct' => $correct, 'tolerance' => $tolerance]);
        $this->assertTrue($engine->isCorrect($q('multiple', ['A', 'C']), ['C', 'A']));
        $this->assertFalse($engine->isCorrect($q('multiple', ['A', 'C']), ['A']));
        $this->assertFalse($engine->isCorrect($q('multiple', ['A', 'C']), ['A', 'B', 'C']));
        $this->assertTrue($engine->isCorrect($q('numerical', ['7.2']), ['7.20']));
        $this->assertTrue($engine->isCorrect($q('numerical', ['3.14'], 0.01), ['3.15']));
        $this->assertFalse($engine->isCorrect($q('numerical', ['3.14'], 0.01), ['3.2']));
        $this->assertFalse($engine->isCorrect($q('numerical', ['0']), ['abc']));
        $this->assertTrue($engine->isCorrect($q('fill', ['new delhi', 'delhi']), ['  New   Delhi ']));
        $this->assertFalse($engine->isCorrect($q('fill', ['delhi']), ['mumbai']));
    }

    public function test_daily_quiz_is_shared_and_allows_one_attempt(): void
    {
        $a = $this->getJson('/api/daily-quiz')->assertOk()->json('data');
        $this->assertSame($a['id'], $this->getJson('/api/daily-quiz')->json('data.id'));
        $this->assertSame(5, $a['questions_count']);
        $paper = $this->start($a['slug']);
        $this->answer($paper['id'], $paper['questions'][0]['id'], Question::find($paper['questions'][0]['id'])->correct)->assertOk();
        $this->postJson("/api/attempts/{$paper['id']}/submit")->assertOk();
        $this->postJson("/api/exams/{$a['id']}/start")->assertStatus(422);
        $this->getJson('/api/study/dashboard')->assertJsonPath('data.streak', 1)->assertJsonPath('data.xp', 12);
        $this->getJson('/api/exams')->assertJsonMissing(['kind' => 'daily']);
        $this->travel(1)->days();
        $this->assertNotSame($a['id'], $this->getJson('/api/daily-quiz')->json('data.id'));
        $this->getJson('/api/study/dashboard')->assertJsonPath('data.streak', 1);
        $this->travel(1)->days();
        $this->getJson('/api/study/dashboard')->assertJsonPath('data.streak', 0);
    }

    public function test_teachers_build_tests_from_their_own_questions(): void
    {
        $this->actingAs($this->student)->getJson('/api/admin/questions')->assertStatus(403);
        $teacher = User::factory()->create();
        $teacher->staffRoles()->attach(Role::where('name', 'teacher')->value('id'));
        $this->actingAs($teacher->fresh());

        $csv = "type,category,subject,topic,difficulty,question,option_a,option_b,option_c,option_d,correct,explanation\n"
            ."single,SSC,Maths,Sums,easy,\"What is 2, plus 2?\",3,4,5,6,B,Four\nmultiple,SSC,Maths,Sums,easy,Even numbers?,2,3,4,5,\"A,C\",\nnumerical,SSC,Maths,Sums,easy,10 x 10?,,,,,100,\n";
        $this->post('/api/admin/questions/import', ['file' => UploadedFile::fake()->createWithContent('q.csv', $csv)], ['Accept' => 'application/json'])->assertStatus(201)->assertJsonPath('data.imported', 3);
        $this->post('/api/admin/questions/import', ['file' => UploadedFile::fake()->createWithContent('q.csv', $csv."single,SSC,Maths,,easy,Bad,1,2,,,Z,\n")], ['Accept' => 'application/json'])->assertStatus(422);
        $this->getJson('/api/admin/questions')->assertJsonPath('data.total', 3);

        $mine = Question::where('created_by', $teacher->id)->pluck('id')->all();
        $exam = ['title' => 'Class test', 'kind' => 'topic', 'difficulty' => 'easy', 'duration_minutes' => 10, 'marks_correct' => 1, 'marks_wrong' => 0, 'shuffle_questions' => false, 'shuffle_options' => false, 'is_published' => true];
        $id = $this->postJson('/api/admin/exams', [...$exam, 'question_ids' => $mine])->assertOk()->json('data.id');
        $this->postJson('/api/admin/exams', [...$exam, 'question_ids' => [Question::where('created_by', $this->admin->id)->value('id')]])->assertStatus(422);
        $this->postJson('/api/admin/exams', [...$exam, 'question_ids' => []])->assertStatus(422);
        $this->putJson('/api/admin/exams/'.Exam::where('created_by', $this->admin->id)->value('id'), [...$exam, 'question_ids' => $mine])->assertStatus(403);
        $this->getJson("/api/admin/exams/{$id}")->assertJsonCount(3, 'data.questions');
    }

    public function test_starter_questions_are_fully_translated(): void
    {
        $starts = array_keys(require database_path('seeders/data/question_translations.php'));
        foreach ($starts as $start) {
            $this->assertSame(1, Question::whereNull('source')->get()->filter(fn ($q) => str_starts_with($q->body, $start))->count(), $start);
        }
        foreach (Question::whereNotIn('subject', ['English', 'Punjabi'])->get() as $q) {
            $this->assertSame(['hi', 'pa'], array_keys($q->translations ?? []), $q->body);
            foreach ($q->translations as $t) {
                $this->assertNotEmpty($t['explanation']);
                $q->type === 'fill' && $this->assertNotEmpty($t['answers']);
                isset($t['options']) && $this->assertSame(array_column($q->options, 'key'), array_keys($t['options']), $q->body);
            }
        }
        foreach (Question::whereIn('subject', ['English', 'Punjabi'])->whereNotNull('translations')->get() as $q) {
            $this->assertSame([['explanation'], ['explanation']], array_values(array_map('array_keys', $q->translations)), 'a language paper stays in its own language: '.$q->body);
        }
    }

    public function test_paper_carries_languages_without_leaking_answers(): void
    {
        $paper = $this->start('punjab-gk-quick-test');
        $fill = collect($paper['questions'])->firstWhere('type', 'fill');
        $this->assertStringContainsString('लिपि', $fill['translations']['hi']['body']);
        $this->assertSame(['body'], array_keys($fill['translations']['pa']));
        $this->answer($paper['id'], $fill['id'], ['ਗੁਰਮੁਖੀ'])->assertOk();
        $this->postJson("/api/attempts/{$paper['id']}/submit")->assertOk();
        $done = collect($this->getJson("/api/attempts/{$paper['id']}")->json('data.questions'))->firstWhere('id', $fill['id']);
        $this->assertTrue($done['is_correct']);
        $this->assertSame('ਗੁਰਮੁਖੀ', $done['translations']['pa']['answers'][0]);
    }

    public function test_staff_add_translations_by_form_and_csv(): void
    {
        $this->actingAs($this->admin);
        $q = ['type' => 'single', 'subject' => 'Maths', 'difficulty' => 'easy', 'body' => 'Two plus two?', 'options' => [['key' => 'A', 'text' => 'Four'], ['key' => 'B', 'text' => 'Five']], 'correct' => ['A']];
        $made = $this->postJson('/api/admin/questions', [...$q, 'translations' => ['hi' => ['body' => 'दो और दो?', 'options' => ['A' => 'चार', 'B' => ''], 'explanation' => null, 'answers' => []], 'pa' => ['body' => '']]])->assertStatus(201)->json('data');
        $this->assertSame(['hi' => ['body' => 'दो और दो?', 'options' => ['A' => 'चार']]], $made['translations']);
        $this->putJson("/api/admin/questions/{$made['id']}", $q)->assertOk();
        $this->assertNotNull(Question::find($made['id'])->translations); // not sent, so kept
        $this->postJson('/api/admin/questions', [...$q, 'translations' => ['fr' => ['body' => 'x']]])->assertStatus(422);

        $csv = "type,subject,difficulty,question,option_a,option_b,correct,question_hi,option_a_hi,option_b_hi,correct_hi\nsingle,Maths,easy,Pick one,One,Two,A,एक चुनें,एक,दो,\nfill,GK,easy,Capital?,,,delhi,राजधानी?,,,दिल्ली\n";
        $this->post('/api/admin/questions/import', ['file' => UploadedFile::fake()->createWithContent('q.csv', $csv)], ['Accept' => 'application/json'])->assertStatus(201);
        $this->assertSame(['body' => 'एक चुनें', 'options' => ['A' => 'एक', 'B' => 'दो']], Question::where('body', 'Pick one')->first()->translations['hi']);
        $this->assertTrue(app(ExamEngine::class)->isCorrect(Question::where('body', 'Capital?')->first(), ['दिल्ली']));
    }

    public function test_each_exam_has_its_own_daily_quiz_in_the_official_proportions(): void
    {
        $punjab = Category::where('slug', 'punjab-exams')->first();
        $neet = Category::where('slug', 'neet')->first();
        $mixed = $this->getJson('/api/daily-quiz')->json('data');
        $mine = $this->getJson("/api/daily-quiz?category_id={$punjab->id}")->assertOk()->assertJsonPath('data.questions_count', 10)->assertJsonPath('data.marks_wrong', 0.25)->json('data');
        $this->assertNotSame($mixed['id'], $mine['id']);
        $this->assertSame([$neet->id], Exam::find($this->getJson("/api/daily-quiz?category_id={$neet->id}")->json('data.id'))->questions->pluck('category_id')->unique()->all());

        $questions = Exam::find($mine['id'])->questions;
        $this->assertSame([$punjab->id], $questions->pluck('category_id')->unique()->all());
        $this->assertCount(7, $questions->pluck('subject')->unique());
        $this->travel(1)->days();
        $next = Exam::find($this->getJson("/api/daily-quiz?category_id={$punjab->id}")->json('data.id'))->questions;
        $this->assertEmpty($next->pluck('id')->intersect($questions->pluck('id')));

        // The student's own exam is used when none is asked for.
        $this->student->profile()->updateOrCreate([], ['target_exam' => 'Punjab Exams']);
        $this->actingAs($this->student->fresh())->getJson('/api/daily-quiz')->assertJsonPath('data.category_id', $punjab->id);
    }

    public function test_two_daily_quizzes_on_one_day_earn_points_once(): void
    {
        foreach (['punjab-exams', 'neet'] as $slug) {
            $quiz = $this->getJson('/api/daily-quiz?category_id='.Category::where('slug', $slug)->value('id'))->json('data');
            $paper = $this->start($quiz['slug']);
            $this->answer($paper['id'], $paper['questions'][0]['id'], Question::find($paper['questions'][0]['id'])->correct)->assertOk();
            $this->postJson("/api/attempts/{$paper['id']}/submit")->assertOk();
        }
        $this->getJson('/api/study/dashboard')->assertJsonPath('data.xp', 12);
    }

    public function test_made_questions_have_one_right_answer_and_three_languages(): void
    {
        $maker = new QuestionMaker();
        $recipes = (new \ReflectionClass($maker))->getConstant('RECIPES');
        foreach ($recipes as $subject => $names) {
            foreach ($names as $name) {
                for ($i = 0; $i < 150; $i++) {
                    $q = $maker->make($subject, $name);
                    $texts = array_column($q['options'], 'text');
                    $this->assertCount(4, array_unique($texts), "$name: ".$q['body']);
                    $this->assertCount(1, $q['correct']);
                    $this->assertStringNotContainsString('-', implode('', preg_grep('/^[₹]?-/', $texts)), "$name: negative option");
                    $right = $texts[ord($q['correct'][0]) - 65];
                    $this->assertStringContainsString(rtrim(explode(' ', $right)[0], '%'), $q['explanation'], "$name: ".$q['body']);
                    $this->assertNotEmpty($q['translations']['hi']['body']);
                    $this->assertNotEmpty($q['translations']['pa']['body']);
                }
            }
        }
    }

    public function test_punjab_police_and_railway_follow_the_official_syllabus(): void
    {
        $this->seed(StudyHubSeeder::class); // a second deploy adds nothing
        foreach ([
            'punjab-police' => [120, '0.00', ['General Knowledge' => 20, 'Punjab History and Culture' => 15, 'Numerical Ability' => 20, 'Logical Reasoning' => 20, 'English' => 10, 'Punjabi' => 10, 'Computer (ICT)' => 5]],
            'railway-ntpc' => [90, '0.33', ['Numerical Ability' => 30, 'Logical Reasoning' => 30, 'General Knowledge' => 34, 'Computer (ICT)' => 6]],
        ] as $slug => [$minutes, $wrong, $subjects]) {
            $category = Category::where('slug', $slug)->first();
            $mocks = Exam::where('category_id', $category->id)->where('kind', 'full')->get();
            $this->assertCount(3, $mocks);
            foreach ($mocks as $mock) {
                $this->assertSame([$minutes, $wrong, true], [$mock->duration_minutes, number_format($mock->marks_wrong, 2), $mock->is_published]);
                $this->assertEquals($subjects, $mock->questions->countBy('subject')->all());
                $this->assertCount(100, $mock->questions->unique('id'));
            }
            $tests = $this->getJson("/api/exams?category_id={$category->id}&kind=subject")->assertOk()->json('data');
            $this->assertLessThanOrEqual(12, $tests['total'], 'the syllabus page shows one page of subject tests');
            $this->assertEqualsCanonicalizing(array_keys($subjects), array_values(array_unique(array_column($tests['data'], 'subject'))));
            $this->assertSame(10, $this->getJson("/api/daily-quiz?category_id={$category->id}")->assertOk()->json('data.questions_count'));
            $this->assertSame(3, Product::where('category_id', $category->id)->where('price', 0)->count());
            foreach (Question::where('category_id', $category->id)->get() as $q) {
                $texts = array_column($q->options, 'text');
                $this->assertCount(4, array_unique($texts), $q->body);
                $this->assertContains($q->correct[0], array_column($q->options, 'key'));
                foreach (['hi', 'pa'] as $lang) {
                    isset($q->translations[$lang]['options']) && $this->assertCount(4, array_unique($q->translations[$lang]['options']), "{$lang}: {$q->body}");
                }
            }
        }
        $this->assertSame(50, Exam::where('slug', 'punjab-police-paper-2-punjabi-qualifying-test-1')->first()->questions()->count());
    }

    public function test_pattern_mock_and_daily_desk(): void
    {
        Process::fake(['*' => Process::result('<a href="https://sssb.punjab.gov.in/a b.pdf">Syllabus for the post of Clerk 2027</a><a href="https://evil.test/x.pdf">Syllabus for the post of nobody</a><a href="javascript:alert(1)">Answer key for everybody.pdf</a>')]);
        app(OfficialUpdates::class)->refresh('PSSSB');
        $punjab = Category::where('slug', 'punjab-exams')->first();
        $first = Exam::where('category_id', $punjab->id)->where('title', 'PSSSB Clerk Pattern Mock 1')->withCount('questions')->first();
        $this->assertSame([100, true], [$first->questions_count, $first->is_published]);
        $this->assertSame(['General Knowledge' => 25, 'Punjab History and Culture' => 17, 'Logical Reasoning' => 17, 'Numerical Ability' => 8, 'Punjabi' => 13, 'English' => 12, 'Computer (ICT)' => 8], $first->questions->countBy('subject')->all());

        $this->actingAs($this->student)->getJson('/api/admin/daily-desk')->assertStatus(403);
        $this->postJson("/api/admin/categories/{$punjab->id}/pattern-mock")->assertStatus(403);
        $desk = $this->actingAs($this->admin)->getJson('/api/admin/daily-desk')->assertOk()->json('data');
        $this->assertSame(['Syllabus for the post of Clerk 2027'], array_column($desk['updates']['items'], 'title'));
        $this->assertStringEndsWith('+00:00', $desk['updates']['items'][0]['found_at']);
        $row = collect($desk['exams'])->firstWhere('id', $punjab->id);
        $this->assertSame(10, $row['quiz']['questions_count']);
        $this->assertGreaterThan(0, $row['days_left']);

        $made = $this->postJson("/api/admin/categories/{$punjab->id}/pattern-mock")->assertStatus(201)->assertJsonPath('data.questions_count', 100)->json('data');
        $this->assertFalse(Exam::find($made['id'])->is_published);
        $this->postJson('/api/admin/categories/'.Category::where('slug', 'neet')->value('id').'/pattern-mock')->assertStatus(422);
    }

    public function test_daily_desk_still_opens_when_a_board_website_is_down(): void
    {
        Process::fake(['*' => Process::result(errorOutput: 'curl: (22) 503', exitCode: 22)]);
        $this->actingAs($this->admin)->getJson('/api/admin/daily-desk?refresh=1')->assertOk()->assertJsonPath('data.updates.items', [])->assertJsonPath('data.updates.boards.0.checked_at', null);
    }
}
