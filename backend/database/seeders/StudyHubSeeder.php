<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Community;
use App\Models\Conversation;
use App\Models\Coupon;
use App\Models\Exam;
use App\Models\Product;
use App\Models\Question;
use App\Models\Role;
use App\Models\Setting;
use App\Models\Slider;
use App\Models\User;
use App\Support\Permissions;
use App\Services\Study\PaperBuilder;
use App\Services\Study\QuestionMaker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Starter content for AB Study Hub: exam categories, original notes, a question
 * bank, mock tests and three communities.
 *
 * Content is created once (guarded by a settings flag), so admin edits survive
 * the db:seed that runs on every boot. The seeded PDFs are rebuilt whenever
 * they are missing, because free hosts wipe the disk on every restart.
 */
class StudyHubSeeder extends Seeder
{
    private const FLAG = 'studyhub_content_v1';
    private const CLASS_TEN = 'studyhub_class_ten_v1';
    private const PUNJAB = 'studyhub_punjab_pattern_v1';
    private const JOBS = 'studyhub_job_banners_v1';
    private const SYLLABUS = 'studyhub_police_railway_v1';
    private const TRANSLATED = 'studyhub_question_translations_v1';

    public function run(): void
    {
        foreach (Permissions::ROLES as $name => [$label, $permissions]) {
            Role::updateOrCreate(['name' => $name], ['label' => $label, 'permissions' => $permissions]);
        }

        // Optional demo teacher, like DEMO_USER_* in DatabaseSeeder.
        if (env('DEMO_TEACHER_EMAIL') && env('DEMO_TEACHER_PASSWORD') && ! DatabaseSeeder::deleted((string) env('DEMO_TEACHER_EMAIL'))) {
            $teacher = User::updateOrCreate(['email' => (string) env('DEMO_TEACHER_EMAIL')], [
                'name' => 'Demo Teacher', 'password' => Hash::make((string) env('DEMO_TEACHER_PASSWORD')),
                'role' => User::ROLE_BASIC_USER, 'status' => User::STATUS_ACTIVE,
            ]);
            $teacher->forceFill(['email_verified_at' => now()])->save();
            $teacher->staffRoles()->syncWithoutDetaching(Role::where('name', 'teacher')->pluck('id'));
        }

        if (! Setting::get(self::FLAG)) {
            DB::transaction(function () {
                $this->content(User::where('role', User::ROLE_ADMIN)->orderBy('id')->first());
                Setting::set(self::FLAG, now()->toDateTimeString());
            });
        }

        if (! Setting::get(self::TRANSLATED)) {
            $this->translateQuestions();
            Setting::set(self::TRANSLATED, now()->toDateTimeString());
        }

        if (! Setting::get(self::PUNJAB)) {
            DB::transaction(function () {
                $this->punjabPattern();
                Setting::set(self::PUNJAB, now()->toDateTimeString());
            });
        }

        if (! Setting::get(self::CLASS_TEN)) {
            DB::transaction(function () {
                $this->classTen();
                Setting::set(self::CLASS_TEN, now()->toDateTimeString());
            });
        }

        if (! Setting::get(self::SYLLABUS)) {
            DB::transaction(function () {
                $this->syllabusExams();
                Setting::set(self::SYLLABUS, now()->toDateTimeString());
            });
        }

        if (! Setting::get(self::JOBS)) {
            DB::transaction(function () {
                foreach (require __DIR__.'/data/job_banners.php' as $banner) {
                    Slider::create($banner);
                }
                Setting::set(self::JOBS, now()->toDateTimeString());
            });
        }

        foreach (glob(resource_path('notes/*-notes-??.pdf')) as $book) {
            $this->storeBook(basename($book, '.pdf'), $book);
        }

        foreach (require __DIR__.'/data/notes.php' as $slug => $pages) {
            // Full three-language notes, made from the Learn courses by frontend/scripts/make-notes-pdf.mjs.
            $book = resource_path("notes/{$slug}.pdf");
            if (is_file($book)) {
                $this->storeBook($slug, $book);
            } elseif (! Storage::disk('local')->exists($this->path($slug))) {
                $name = Product::withTrashed()->where('slug', $slug)->value('name');
                $name && Storage::disk('local')->put($this->path($slug), $this->pdf($name, $pages));
            }
        }
    }

    private function storeBook(string $slug, string $book): void
    {
        $disk = Storage::disk('local');
        if (! $disk->exists($this->path($slug)) || $disk->size($this->path($slug)) !== filesize($book)) {
            $disk->put($this->path($slug), file_get_contents($book));
        }
    }

    /** Punjab Police Constable and Railway NTPC: pattern, question bank, mocks, subject tests and free books. */
    private function syllabusExams(): void
    {
        $admin = User::where('role', User::ROLE_ADMIN)->orderBy('id')->first();
        if (! $admin) {
            return;
        }
        $rules = "Questions are written by AB Study Hub. This is not an official paper.\nAnswers save as you go. When the time ends, the test submits itself.";
        [$maths, $reasoning] = [QuestionMaker::MATHS, QuestionMaker::REASONING];
        // The official papers give one total for general awareness. The split inside it is ours.
        $exams = [
            'punjab-police' => ['Punjab Police', 'Constable written exam: Paper 1 and the qualifying Punjabi paper.', [
                'title' => 'Punjab Police Constable', 'source_url' => 'https://cdn.digialm.com/per/g01/pub/726/EForms/image/ImageDocUpload/11/1115809946637605227831.pdf',
                'minutes' => 120, 'right' => 1, 'wrong' => 0, 'instructions' => "Follows Paper 1 of the Constable exam: 100 questions, 1 mark each, no negative marking.\n{$rules}",
                'subjects' => ['General Knowledge' => 20, 'Punjab History and Culture' => 15, $maths => 20, $reasoning => 20, 'English' => 10, 'Punjabi' => 10, 'Computer (ICT)' => 5],
            ], ['General Knowledge', 'Punjab History and Culture', 'English', 'Punjabi', 'Computer (ICT)']],
            'railway-ntpc' => ['Railway NTPC', 'CBT 1 and CBT 2 for Graduate and Undergraduate posts.', [
                'title' => 'Railway NTPC CBT 1', 'source_url' => 'https://rrb.indianrailways.gov.in',
                'minutes' => 90, 'right' => 1, 'wrong' => 0.33, 'instructions' => "Follows CBT 1: 100 questions, 1 mark each, one third off for a wrong answer.\n{$rules}",
                'subjects' => [$maths => 30, $reasoning => 30, 'General Knowledge' => 34, 'Computer (ICT)' => 6],
            ], ['General Knowledge', 'Computer (ICT)']],
        ];
        $bank = json_decode(file_get_contents(__DIR__.'/data/syllabus.json'), true, flags: JSON_THROW_ON_ERROR);

        foreach ($exams as $slug => [$name, $description, $pattern, $shared]) {
            $category = Category::firstOrCreate(['slug' => $slug], ['name' => $name, 'description' => $description, 'status' => 'active']);
            $category->update(['pattern' => $pattern]);
            $rows = [];
            foreach ($bank['exams'][$slug] as $subject => $keys) {
                foreach ($keys as $key) {
                    foreach ($bank['lessons'][$key]['quiz'] as $quiz) {
                        $rows[] = $this->quizRow($subject, $bank['lessons'][$key], $quiz);
                    }
                }
            }
            $written = $this->addRows($rows, $category->id, $admin->id);
            $more = $this->addRows(array_filter(require __DIR__.'/data/punjab_questions.php', fn ($row) => in_array($row[0], $shared, true)), $category->id, $admin->id);

            for ($n = 1; $n <= 3; $n++) {
                app(PaperBuilder::class)->mock($category, $admin, null, true);
            }
            $perQuestion = $pattern['minutes'] / array_sum($pattern['subjects']);
            $test = function (string $title, string $subject, array $ids, float $minutes) use ($category, $admin, $pattern, $rules) {
                $exam = Exam::create([
                    'title' => $title, 'slug' => Str::slug($title), 'category_id' => $category->id, 'kind' => 'subject', 'subject' => $subject, 'difficulty' => 'medium',
                    'duration_minutes' => (int) ceil($minutes), 'marks_correct' => 1, 'marks_wrong' => $pattern['wrong'], 'is_published' => true, 'created_by' => $admin->id, 'instructions' => $rules,
                ]);
                $exam->questions()->attach(collect($ids)->mapWithKeys(fn ($id, $i) => [$id => ['position' => $i]])->all());
            };
            foreach ($written as $subject => $ids) {
                foreach (collect($ids)->split(max(1, (int) round(count($ids) / 22))) as $n => $part) {
                    $test("{$name} {$subject} Test ".($n + 1), $subject, $part->values()->all(), $part->count() * $perQuestion);
                }
            }
            if ($slug === 'punjab-police') {
                $test('Punjab Police Paper 2 Punjabi (qualifying) Test 1', 'Punjabi', array_slice([...$written['Punjabi'], ...$more['Punjabi']], 0, 50), 60);
            }
            foreach (['en' => 'English', 'hi' => 'Hindi', 'pa' => 'Punjabi'] as $lang => $language) {
                Product::firstOrCreate(['slug' => "{$slug}-notes-{$lang}"], [
                    'category_id' => $category->id, 'type' => 'free_resource', 'name' => "{$pattern['title']} Full Notes ({$language})", 'subject' => 'All subjects', 'price' => 0, 'currency' => 'INR',
                    'short_description' => "The {$name} syllabus in {$language}, topic by topic, with examples and questions.", 'description' => "The {$name} syllabus in {$language}: easy notes, examples, points to remember and questions with answers. Current affairs are not included, because they change every day.",
                    'author_name' => 'AB Study Hub Team', 'language' => $lang, 'preview_pages' => 0, 'downloadable' => true, 'featured' => $lang === 'pa' || $slug === 'railway-ntpc' && $lang === 'hi', 'status' => 'active', 'created_by' => $admin->id,
                    'product_file' => $this->path("{$slug}-notes-{$lang}"), 'tags' => [$name, 'Syllabus'],
                ]);
            }
        }
    }

    /** One lesson quiz question in the shape addRows() reads. A text is a string (the same in every language) or [en, hi, pa]. */
    private function quizRow(string $subject, array $lesson, array $quiz): array
    {
        [$body, $options, $correct, $why] = $quiz;
        $in = fn ($text, int $n) => is_array($text) ? $text[$n] : $text;
        // A language paper is asked in its own language. Only the explanation comes in all three.
        $own = in_array($subject, ['English', 'Punjabi'], true);
        $versions = array_map(fn ($n) => $own && $n > 0 ? [null, null, $in($why, $n)] : [$in($body, $n), array_map(fn ($o) => $in($o, $n), $options), $in($why, $n)], [0, 1, 2]);

        return [$subject, $lesson['topic'], $lesson['level'], chr(65 + $correct), ...$versions];
    }

    /** The PSSSB Clerk pattern, questions written for it, and the first full mock. */
    private function punjabPattern(): void
    {
        $category = Category::where('slug', 'punjab-exams')->first();
        $admin = User::where('role', User::ROLE_ADMIN)->orderBy('id')->first();
        if (! $category || ! $admin) {
            return;
        }
        // Part B of the Clerk paper, Advt. 04 of 2025. The board gives 25 marks to reasoning: 17 logical, 4 numerical, 4 data.
        $category->update(['pattern' => [
            'title' => 'PSSSB Clerk Pattern', 'source_url' => 'https://sssb.punjab.gov.in/wp-content/themes/ssbtheme/Downloads/2024/Clerk.pdf',
            'minutes' => 100, 'right' => 1, 'wrong' => 0.25,
            'instructions' => "Follows Part B of the PSSSB Clerk paper: 100 questions, 1 mark each, 0.25 off for a wrong answer.\nQuestions are written by AB Study Hub. This is not an official paper.\nAnswers save as you go. When the time ends, the test submits itself.",
            'subjects' => ['General Knowledge' => 25, 'Punjab History and Culture' => 17, QuestionMaker::REASONING => 17, QuestionMaker::MATHS => 8, 'Punjabi' => 13, 'English' => 12, 'Computer (ICT)' => 8],
        ]]);
        $this->addQuestions('punjab_questions', $category->id, $admin->id);
        app(PaperBuilder::class)->mock($category, $admin, null, true);
    }

    /** @return array<string, int[]> ids of the new questions by subject */
    private function addQuestions(string $file, int $categoryId, int $adminId): array
    {
        return $this->addRows(require __DIR__."/data/{$file}.php", $categoryId, $adminId);
    }

    /** @return array<string, int[]> ids of the new questions by subject */
    private function addRows(array $rows, int $categoryId, int $adminId): array
    {
        $ids = [];
        foreach ($rows as $row) {
            [$subject, $topic, $level, $correct, [$body, $options, $why]] = $row;
            $ids[$row[0]][] = Question::create([
                'category_id' => $categoryId, 'type' => 'single', 'subject' => $subject, 'topic' => $topic, 'difficulty' => $level, 'source' => 'AB Study Hub practice',
                'body' => $body, 'explanation' => $why, 'correct' => [$correct], 'created_by' => $adminId,
                'options' => collect($options)->map(fn ($text, $i) => ['key' => chr(65 + $i), 'text' => $text])->all(),
                'translations' => isset($row[5]) ? collect(['hi' => $row[5], 'pa' => $row[6]])->map(fn ($t) => array_filter([
                    'body' => $t[0], 'explanation' => $t[2], 'options' => $t[1] ? collect($t[1])->mapWithKeys(fn ($text, $i) => [chr(65 + $i) => $text])->all() : null,
                ]))->all() : null,
            ])->id;
        }

        return $ids;
    }

    /** Class 10 practice, and the welcome coupon on the home page. */
    private function classTen(): void
    {
        $admin = User::where('role', User::ROLE_ADMIN)->orderBy('id')->first();
        if (! $admin) {
            return;
        }
        $category = Category::firstOrCreate(['slug' => 'class-10'], ['name' => 'Class 10', 'description' => 'Science and mathematics for the Class 10 board exam.', 'status' => 'active']);
        foreach ($this->addQuestions('class10_questions', $category->id, $admin->id) as $subject => $ids) {
            $test = Exam::create([
                'title' => "Class 10 {$subject} Test 1", 'slug' => Str::slug("class-10-{$subject}-test-1"), 'category_id' => $category->id, 'kind' => 'subject', 'subject' => $subject,
                'duration_minutes' => 15, 'marks_correct' => 1, 'marks_wrong' => 0, 'is_published' => true, 'created_by' => $admin->id,
                'instructions' => "Answers save as you go. When the time ends, the test submits itself.\nYou can mark questions and return to them before submitting.",
            ]);
            $test->questions()->attach(collect($ids)->mapWithKeys(fn ($id, $i) => [$id => ['position' => $i]])->all());
        }
        Coupon::where('code', 'WELCOME20')->update(['show_on_site' => true]);
    }

    /** Adds Hindi and Punjabi to the starter questions, skipping any that staff have changed or translated. */
    private function translateQuestions(): void
    {
        $translations = require __DIR__.'/data/question_translations.php';
        foreach (require __DIR__.'/data/questions.php' as [, , , , , $body]) {
            $found = collect($translations)->first(fn ($t, $start) => str_starts_with($body, $start));
            $found && Question::where('body', $body)->whereNull('translations')->get()->each->update([
                'translations' => collect($found)->map(fn ($t) => array_filter([
                    'body' => $t[0], 'explanation' => $t[2], 'answers' => $t[3] ?? null,
                    'options' => $t[1] ? collect($t[1])->mapWithKeys(fn ($text, $i) => [chr(65 + $i) => $text])->all() : null,
                ]))->all(),
            ]);
        }
    }

    private function content(User $admin): void
    {
        $categories = [];
        foreach ([
            'SSC' => 'CGL, CHSL, MTS and other Staff Selection Commission exams.',
            'Banking' => 'IBPS and SBI clerk and PO exams.',
            'UPSC' => 'Civil services prelims: polity, history and geography.',
            'Punjab Exams' => 'PSSSB, Punjab Police and other state exams.',
            'JEE' => 'Physics, chemistry and mathematics for engineering entrance.',
            'NEET' => 'Biology, chemistry and physics for medical entrance.',
        ] as $name => $description) {
            $categories[$name] = Category::firstOrCreate(['slug' => Str::slug($name)], ['name' => $name, 'description' => $description, 'status' => 'active'])->id;
        }

        $products = [];
        foreach ([
            // slug, exam, type, name, subject, price, was, preview pages, downloadable, featured, summary
            ['ssc-quant-quick-notes', 'SSC', 'pdf_notes', 'SSC Quant Quick Notes', 'Quantitative Aptitude', 149, 299, 2, true, true, 'Percentage, profit and loss, time and work, and speed: the formulas and shortcuts, one topic a page.'],
            ['banking-reasoning-notes', 'Banking', 'pdf_notes', 'Banking Reasoning Notes', 'Reasoning', 129, 249, 1, true, false, 'How to approach syllogism, coding and seating puzzles, with the traps to avoid.'],
            ['indian-polity-revision', 'UPSC', 'ebook', 'Indian Polity Revision Notes', 'Indian Polity', 199, 399, 2, false, true, 'Constitution, Fundamental Rights, Parliament and the Schedules, ready for a last-week revision.'],
            ['punjab-gk-notes', 'Punjab Exams', 'pdf_notes', 'Punjab GK for State Exams', 'Punjab GK', 99, 199, 1, true, true, 'Rivers and regions, history and culture of Punjab, as asked in PSSSB and Punjab Police papers.'],
            ['jee-mechanics-formulas', 'JEE', 'pdf_notes', 'JEE Mechanics Formula Sheet', 'Physics', 179, null, 1, true, false, 'Motion, laws of motion, energy and momentum: every formula with the condition for using it.'],
            ['neet-cell-genetics', 'NEET', 'pdf_notes', 'NEET Cell and Genetics Notes', 'Biology', 179, 299, 1, true, false, 'Cell organelles, division and genetics in short, exam-ready points.'],
            ['english-error-spotting', 'SSC', 'free_resource', 'English Error Spotting Rules', 'English', 0, null, 0, true, true, 'The grammar rules behind most error-spotting questions. Free for every student.'],
            ['ssc-mock-series', 'SSC', 'test_series', 'SSC Mock Test Series', 'All subjects', 249, 499, 0, true, true, 'Timed mock tests with negative marking, solutions and rank.'],
            ['ssc-complete-pack', 'SSC', 'bundle', 'SSC Complete Pack', 'All subjects', 329, 398, 0, true, true, 'Quant notes, error spotting rules and the full mock series together.'],
        ] as [$slug, $exam, $type, $name, $subject, $price, $was, $preview, $downloadable, $featured, $summary]) {
            $products[$slug] = Product::firstOrCreate(['slug' => $slug], [
                'category_id' => $categories[$exam], 'type' => $type, 'name' => $name, 'subject' => $subject, 'price' => $price, 'original_price' => $was,
                'currency' => 'INR', 'short_description' => $summary, 'description' => $summary, 'author_name' => 'AB Study Hub Team', 'language' => 'en',
                'preview_pages' => $preview, 'downloadable' => $downloadable, 'featured' => $featured, 'status' => 'active', 'created_by' => $admin->id,
                'product_file' => in_array($type, ['test_series', 'bundle'], true) ? null : $this->path($slug), 'tags' => [$exam, $subject],
                'access_days' => $type === 'test_series' ? 365 : null,
            ]);
        }
        $products['ssc-complete-pack']->bundleProducts()->sync(collect($products)->only('ssc-quant-quick-notes', 'english-error-spotting', 'ssc-mock-series')->pluck('id'));

        $bank = collect(require __DIR__.'/data/questions.php')->map(function ($q) use ($categories, $admin) {
            [$exam, $type, $subject, $topic, $difficulty, $body, $options, $correct, $why] = $q;

            return Question::create([
                'category_id' => $categories[$exam], 'type' => $type, 'subject' => $subject, 'topic' => $topic, 'difficulty' => $difficulty, 'body' => $body, 'explanation' => $why,
                'options' => $options ? collect($options)->map(fn ($text, $i) => ['key' => chr(65 + $i), 'text' => $text])->all() : null,
                'correct' => explode(',', $correct), 'created_by' => $admin->id,
            ]);
        });

        $rules = "Each correct answer earns marks and each wrong answer loses some, as shown above.\nAnswers save as you go. When the time ends, the test submits itself.\nYou can mark questions and return to them before submitting.";
        foreach ([
            // title, exam, kind, minutes, marks, negative, paid?, which questions
            ['SSC Foundation Mock 1', 'SSC', 'full', 15, 2, 0.5, false, fn ($q) => in_array($q->subject, ['Quantitative Aptitude', 'English'], true)],
            ['SSC Full Mock 2', 'SSC', 'full', 25, 2, 0.5, true, fn ($q) => in_array($q->subject, ['Quantitative Aptitude', 'English', 'Reasoning', 'Indian Polity'], true)],
            ['Reasoning Speed Test', 'Banking', 'subject', 10, 1, 0.25, false, fn ($q) => $q->subject === 'Reasoning'],
            ['Polity and GK Test', 'UPSC', 'subject', 10, 2, 0.66, false, fn ($q) => in_array($q->subject, ['Indian Polity', 'History', 'Geography'], true)],
            ['Punjab GK Quick Test', 'Punjab Exams', 'topic', 5, 1, 0, false, fn ($q) => $q->subject === 'Punjab GK'],
            ['Science Foundation Test', 'JEE', 'full', 15, 4, 1, false, fn ($q) => in_array($q->subject, ['Physics', 'Mathematics', 'Chemistry', 'Biology'], true)],
        ] as [$title, $exam, $kind, $minutes, $marks, $negative, $paid, $pick]) {
            $picked = $bank->filter($pick)->values();
            $test = Exam::create([
                'title' => $title, 'slug' => Str::slug($title), 'category_id' => $categories[$exam], 'product_id' => $paid ? $products['ssc-mock-series']->id : null,
                'kind' => $kind, 'subject' => $kind === 'full' ? null : $picked->first()->subject, 'duration_minutes' => $minutes, 'marks_correct' => $marks, 'marks_wrong' => $negative,
                'instructions' => $rules, 'is_published' => true, 'created_by' => $admin->id,
            ]);
            $test->questions()->attach($picked->mapWithKeys(fn ($q, $i) => [$q->id => ['position' => $i]])->all());
        }

        foreach ([
            ['SSC CGL Study Circle', 'SSC', 'public', 'Share strategy, ask for help and keep each other on schedule.'],
            ['Punjab Exams Group', 'Punjab Exams', 'public', 'For PSSSB and Punjab Police students. Post in Punjabi, Hindi or English.'],
            ['JEE Problem Solvers', 'JEE', 'private', 'One hard problem a day. Tell us your target year when you join.'],
        ] as [$name, $exam, $visibility, $description]) {
            $community = Community::create([
                'name' => $name, 'slug' => Str::slug($name), 'description' => $description, 'visibility' => $visibility, 'category_id' => $categories[$exam], 'owner_id' => $admin->id,
                'join_code' => Str::upper(Str::random(8)), 'rules' => "Be respectful.\nShare only material you wrote or are allowed to share.\nNever post phone numbers or payment requests.",
            ]);
            $community->members()->create(['user_id' => $admin->id, 'role' => 'owner']);
            Conversation::create(['type' => 'community', 'community_id' => $community->id])->participants()->create(['user_id' => $admin->id]);
            $community->posts()->create(['user_id' => $admin->id, 'kind' => 'announcement', 'pinned' => true, 'title' => 'Welcome! Introduce yourself', 'body' => 'Tell the group your target exam and the subject you find hardest. Someone here has probably just worked through it.']);
        }

        Coupon::firstOrCreate(['code' => 'WELCOME20'], ['type' => 'percent', 'value' => 20, 'max_discount' => 100, 'min_amount' => 99, 'per_user_limit' => 1, 'is_active' => true]);
    }

    private function path(string $slug): string
    {
        return "products/studyhub/{$slug}.pdf";
    }

    private function pdf(string $title, array $pages): string
    {
        $pdf = new \FPDF('P', 'mm', 'A4');
        $pdf->SetAutoPageBreak(false);
        $pdf->SetMargins(22, 22, 22);
        foreach ($pages as $i => [$heading, $lines]) {
            $pdf->AddPage();
            $pdf->SetTextColor(36, 71, 214);
            $pdf->SetFont('Helvetica', 'B', 10);
            $pdf->Cell(0, 6, "AB Study Hub  /  {$title}", 0, 1);
            $pdf->Ln(8);
            $pdf->SetTextColor(20, 26, 50);
            $pdf->SetFont('Helvetica', 'B', 24);
            $pdf->MultiCell(0, 11, $heading);
            $pdf->Ln(6);
            foreach ($lines as $n => $line) {
                $pdf->SetFont('Helvetica', 'B', 12);
                $pdf->Cell(10, 7, (string) ($n + 1));
                $pdf->SetFont('Helvetica', '', 13);
                $pdf->MultiCell(0, 7, $line);
                $pdf->Ln(4);
            }
            $pdf->SetXY(22, 282);
            $pdf->SetFont('Helvetica', '', 9);
            $pdf->SetTextColor(110, 116, 140);
            $pdf->Cell(0, 5, 'Page '.($i + 1).' of '.count($pages), 0, 0, 'R');
        }

        return $pdf->Output('S');
    }
}
