<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Jobs\RefreshBoard;
use App\Models\Category;
use App\Models\Exam;
use App\Models\Product;
use App\Models\Question;
use App\Services\Study\ExamEngine;
use App\Services\Study\OfficialUpdates;
use App\Services\Study\PaperBuilder;
use App\Services\Study\QuestionMaker;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Question bank and exam builder. Teachers manage their own; admins manage all. */
class StaffExamController extends Controller
{
    use ApiResponse;

    public function questions(Request $request)
    {
        $page = $this->mine($request, Question::query())->with('category:id,name')
            ->when($request->filled('search'), fn ($q) => $q->where(fn ($q) => $q->whereLike('body', '%'.$request->string('search').'%')->orWhereLike('topic', '%'.$request->string('search').'%')))
            ->when($request->filled('subject'), fn ($q) => $q->where('subject', $request->string('subject')))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->string('type')))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->latest('id')->paginate(min(100, max(1, $request->integer('per_page', 20))));

        return $this->success($page);
    }

    public function storeQuestion(Request $request)
    {
        return $this->success(Question::create([...$this->question($request->all()), 'created_by' => $request->user()->id]), 'Question added', 201);
    }

    public function updateQuestion(Request $request, Question $question)
    {
        $this->own($request, $question);
        $question->update($this->question($request->all()));

        return $this->success($question, 'Question updated');
    }

    public function deleteQuestion(Request $request, Question $question)
    {
        $this->own($request, $question);
        DB::table('exam_questions')->where('question_id', $question->id)->delete();
        $question->delete(); // soft: past results still show it

        return $this->success(null, 'Question deleted');
    }

    /**
     * CSV columns: type, category, subject, topic, difficulty, question, option_a … option_f,
     * correct (e.g. "B", "A,C", "42" or "delhi|new delhi"), explanation, source (e.g. "SSC CGL 2023"). Optional translations use the
     * same names with _hi or _pa: question_hi, option_a_hi, correct_hi, explanation_hi. All rows import, or none do.
     */
    public function import(Request $request)
    {
        $request->validate(['file' => 'required|file|mimes:csv,txt|max:2048']);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = array_map(fn ($h) => Str::snake(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $h))), fgetcsv($handle, null, ',', '"', '') ?: []);
        if ($missing = array_diff(['type', 'subject', 'question', 'correct'], $header)) {
            throw ValidationException::withMessages(['file' => 'Missing columns: '.implode(', ', $missing)]);
        }
        $categories = Category::pluck('id', 'name')->mapWithKeys(fn ($id, $name) => [Str::lower($name) => $id]);
        $rows = [];
        for ($line = 2; ($cells = fgetcsv($handle, null, ',', '"', '')) !== false; $line++) {
            if ($cells === [null] || count(array_filter($cells, fn ($c) => trim((string) $c) !== '')) === 0) {
                continue;
            }
            if (count($rows) >= 1000) {
                throw ValidationException::withMessages(['file' => 'Import up to 1,000 questions at a time.']);
            }
            $r = array_combine($header, array_map(fn ($c) => trim((string) $c), array_slice(array_pad($cells, count($header), ''), 0, count($header))));
            $type = Str::lower($r['type']);
            $choice = in_array($type, Question::CHOICE_TYPES, true);
            try {
                $rows[] = $this->question([
                    'type' => $type, 'category_id' => $categories[Str::lower($r['category'] ?? '')] ?? null, 'subject' => $r['subject'], 'topic' => ($r['topic'] ?? '') ?: null,
                    'difficulty' => Str::lower(($r['difficulty'] ?? '') ?: 'medium'), 'passage' => ($r['passage'] ?? '') ?: null, 'body' => $r['question'], 'explanation' => ($r['explanation'] ?? '') ?: null, 'source' => ($r['source'] ?? '') ?: null,
                    'options' => $choice ? collect(range('a', 'f'))->filter(fn ($k) => ($r["option_$k"] ?? '') !== '')->map(fn ($k) => ['key' => Str::upper($k), 'text' => $r["option_$k"]])->values()->all() : null,
                    'translations' => collect(Question::LANGUAGES)->mapWithKeys(fn ($l) => [$l => [
                        'body' => $r["question_$l"] ?? '', 'explanation' => $r["explanation_$l"] ?? '', 'answers' => explode('|', $r["correct_$l"] ?? ''),
                        'options' => collect(range('a', 'f'))->mapWithKeys(fn ($k) => [Str::upper($k) => $r["option_{$k}_$l"] ?? ''])->all(),
                    ]])->all(),
                    'correct' => array_values(array_map('trim', explode($choice ? ',' : '|', $choice ? Str::upper($r['correct']) : $r['correct']))),
                ]);
            } catch (ValidationException $e) {
                throw ValidationException::withMessages(['file' => "Row {$line}: ".collect($e->errors())->flatten()->first()]);
            }
        }
        DB::transaction(fn () => collect($rows)->each(fn ($row) => Question::create([...$row, 'created_by' => $request->user()->id])));

        return $this->success(['imported' => count($rows)], count($rows).' questions imported', 201);
    }

    public function exams(Request $request)
    {
        return $this->success($this->mine($request, Exam::query())->where('kind', '!=', 'daily')->with('category:id,name', 'product:id,name')
            ->withCount(['questions', 'attempts' => fn ($q) => $q->where('status', 'submitted')])->latest('id')->paginate(20));
    }

    public function exam(Request $request, int $id)
    {
        $exam = Exam::findOrFail($id);
        $this->own($request, $exam);

        return $this->success([...$exam->toArray(), 'questions' => $exam->questions()->get(['questions.id', 'body', 'subject', 'type', 'difficulty'])]);
    }

    public function saveExam(Request $request, ?int $id = null)
    {
        $exam = $id ? Exam::findOrFail($id) : new Exam(['created_by' => $request->user()->id]);
        $id && $this->own($request, $exam);
        $data = $request->validate([
            'title' => 'required|string|max:200', 'category_id' => 'nullable|integer|exists:categories,id', 'product_id' => 'nullable|integer|exists:products,id',
            'instructions' => 'nullable|string|max:5000', 'kind' => 'required|in:full,subject,topic', 'subject' => 'nullable|string|max:120', 'difficulty' => 'required|in:easy,medium,hard',
            'duration_minutes' => 'required|integer|min:1|max:360', 'marks_correct' => 'required|numeric|min:0.25|max:100', 'marks_wrong' => 'required|numeric|min:0|max:100',
            'shuffle_questions' => 'required|boolean', 'shuffle_options' => 'required|boolean', 'max_attempts' => 'nullable|integer|min:1|max:100',
            'opens_at' => 'nullable|date', 'closes_at' => 'nullable|date|after:opens_at', 'is_published' => 'required|boolean',
            'question_ids' => 'present|array|max:300', 'question_ids.*' => 'integer|distinct',
        ]);
        $ids = $this->mine($request, Question::query())->whereIn('id', $data['question_ids'])->pluck('id');
        if ($ids->count() !== count($data['question_ids'])) {
            throw ValidationException::withMessages(['question_ids' => 'Some selected questions are not available to you.']);
        }
        if ($data['is_published'] && $ids->isEmpty()) {
            throw ValidationException::withMessages(['question_ids' => 'Add at least one question before publishing.']);
        }
        if (! empty($data['product_id'])) {
            $product = Product::find($data['product_id']);
            if ($product->created_by !== $request->user()->id && ! $request->user()->hasPermission(Permissions::PRODUCTS_ANY)) {
                throw ValidationException::withMessages(['product_id' => 'Choose one of your own products.']);
            }
        }

        DB::transaction(function () use ($exam, $data) {
            $exam->fill(collect($data)->except('question_ids')->all());
            $exam->slug ??= Str::slug($data['title']).'-'.Str::lower(Str::random(5));
            $exam->save();
            $exam->questions()->sync(collect($data['question_ids'])->mapWithKeys(fn ($q, $i) => [$q => ['position' => $i]])->all());
        });

        return $this->success($exam->only('id', 'slug'), 'Test saved');
    }

    public function deleteExam(Request $request, int $id)
    {
        $exam = Exam::findOrFail($id);
        $this->own($request, $exam);
        $exam->delete();

        return $this->success(null, 'Test deleted');
    }

    /** What needs attention today: quizzes, how long the questions will last, and news from exam boards. */
    public function desk(Request $request, ExamEngine $engine, OfficialUpdates $updates, PaperBuilder $papers, QuestionMaker $maker)
    {
        if ($request->boolean('refresh')) {
            foreach (OfficialUpdates::boards() as $board) {
                RefreshBoard::dispatch($board, true);
            }
        }
        $exams = Category::where('status', 'active')->orderBy('name')->get()->map(function ($c) use ($engine, $papers, $maker) {
            $bank = Question::where('category_id', $c->id)->where('in_daily_pool', true)->get(['id', 'subject']);
            $quiz = $bank->count() >= ExamEngine::DAILY_QUESTIONS ? $engine->dailyQuiz($c) : null;
            $fresh = $bank->whereNotIn('id', $papers->used($c->id, true));
            $daily = $c->pattern ? PaperBuilder::split($c->pattern['subjects'], ExamEngine::PATTERN_QUESTIONS) : null;
            $unused = fn ($s) => $fresh->where('subject', $s)->count() + $maker->factsLeft($s, $c->id); // facts become questions when needed
            $subjects = $daily
                ? collect($daily)->map(fn ($need, $s) => ['subject' => $s, 'a_day' => $need, 'unused' => $n = $unused($s), 'automatic' => QuestionMaker::canMake($s), 'days_left' => QuestionMaker::canMake($s) ? null : intdiv($n, $need)])->values()
                : collect();

            return [
                'id' => $c->id, 'name' => $c->name, 'questions' => $bank->count(), 'quiz' => $quiz?->loadCount('questions')->only('id', 'title', 'questions_count'),
                'pattern' => $c->pattern, 'subjects' => $subjects,
                'days_left' => $daily ? $subjects->whereNotNull('days_left')->min('days_left') : intdiv($fresh->count(), ExamEngine::DAILY_QUESTIONS),
            ];
        });

        return $this->success(['exams' => $exams, 'updates' => $updates->latest()]);
    }

    public function patternMock(Request $request, Category $category, PaperBuilder $papers)
    {
        if (! $category->pattern) {
            throw ValidationException::withMessages(['category' => 'This exam has no pattern yet.']);
        }
        $exam = $papers->mock($category, $request->user())->loadCount('questions');

        return $this->success($exam->only('id', 'title', 'questions_count'), 'Draft mock made', 201);
    }

    private function question(array $input): array
    {
        $choice = in_array($input['type'] ?? '', Question::CHOICE_TYPES, true);
        $data = validator($input, [
            'type' => ['required', Rule::in(Question::TYPES)], 'category_id' => 'nullable|integer|exists:categories,id', 'subject' => 'required|string|max:120', 'topic' => 'nullable|string|max:160', 'source' => 'nullable|string|max:160',
            'difficulty' => 'required|in:easy,medium,hard', 'passage' => 'nullable|string|max:10000', 'body' => 'required|string|max:5000', 'explanation' => 'nullable|string|max:5000',
            'options' => [$choice ? 'required' : 'nullable', 'array', ...($choice ? ['min:2', 'max:6'] : [])], 'options.*.key' => 'required|string|max:2|distinct', 'options.*.text' => 'required|string|max:1000',
            'correct' => 'required|array|min:1|max:10', 'correct.*' => 'required|string|max:200', 'tolerance' => 'nullable|numeric|min:0', 'in_daily_pool' => 'sometimes|boolean',
            'translations' => 'sometimes|nullable|array:'.implode(',', Question::LANGUAGES), 'translations.*' => 'nullable|array:body,passage,options,explanation,answers',
            'translations.*.body' => 'nullable|string|max:5000', 'translations.*.passage' => 'nullable|string|max:10000', 'translations.*.explanation' => 'nullable|string|max:5000',
            'translations.*.options' => 'nullable|array:A,B,C,D,E,F', 'translations.*.options.*' => 'nullable|string|max:1000', 'translations.*.answers' => 'nullable|array|max:10', 'translations.*.answers.*' => 'nullable|string|max:200',
        ])->validate();

        if ($choice && array_diff($data['correct'], array_column($data['options'], 'key'))) {
            throw ValidationException::withMessages(['correct' => 'The correct answer must be one of the options.']);
        }
        if ($choice && $data['type'] !== 'multiple' && count($data['correct']) !== 1) {
            throw ValidationException::withMessages(['correct' => 'This question type has exactly one correct option.']);
        }
        if ($data['type'] === 'numerical' && (count($data['correct']) !== 1 || ! is_numeric($data['correct'][0]))) {
            throw ValidationException::withMessages(['correct' => 'Give one number as the correct answer.']);
        }

        if (array_key_exists('translations', $data)) {
            // Keep only what was filled in; anything missing shows in English.
            $data['translations'] = collect($data['translations'])->map(function ($t) use ($choice) {
                $t = collect($t)->map(fn ($v) => is_array($v) ? array_filter($v, 'filled') : $v)->filter(fn ($v) => filled($v));

                return $t->has('body') ? $t->except($choice ? 'answers' : 'options')->map(fn ($v, $k) => $k === 'answers' ? array_values($v) : $v)->all() : null;
            })->filter()->all() ?: null;
        }

        return [...$data, 'options' => $choice ? $data['options'] : null, 'tolerance' => $data['tolerance'] ?? 0];
    }

    private function mine(Request $request, $query)
    {
        return $request->user()->isAdmin() ? $query : $query->where('created_by', $request->user()->id);
    }

    private function own(Request $request, $model): void
    {
        abort_unless($request->user()->isAdmin() || $model->created_by === $request->user()->id, 403);
    }
}
