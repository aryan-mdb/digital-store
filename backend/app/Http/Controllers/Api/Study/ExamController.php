<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\User;
use App\Services\Study\ExamEngine;
use App\Services\Study\Progress;
use App\Support\PublicUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExamController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ExamEngine $engine)
    {
    }

    public function index(Request $request)
    {
        $page = Exam::where('is_published', true)->where('kind', '!=', 'daily')->with('category', 'product')->withCount('questions')
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->filled('kind'), fn ($q) => $q->where('kind', $request->string('kind')))
            ->when($request->boolean('free'), fn ($q) => $q->whereNull('product_id'))
            ->when($request->filled('search'), fn ($q) => $q->whereLike('title', '%'.$request->string('search').'%'))
            ->latest('id')->paginate(12);

        return $this->success($page->through(fn ($e) => $this->present($e, $request->user())));
    }

    public function show(Request $request, Exam $exam)
    {
        abort_unless($exam->is_published, 404);
        $user = $request->user();
        $exam->load('category', 'product')->loadCount('questions');

        return $this->success([
            ...$this->present($exam, $user), 'instructions' => $exam->instructions,
            'attempts' => $user ? $exam->attempts()->where('user_id', $user->id)->latest('id')->get()->map(fn ($a) => $this->engine->settle($a))->map(fn ($a) => $a->only('id', 'status', 'score', 'max_score', 'started_at', 'submitted_at')) : [],
        ]);
    }

    public function daily(Request $request)
    {
        $target = $request->user()?->profile?->target_exam;
        $category = match (true) {
            $request->filled('category_id') => Category::where('status', 'active')->find($request->integer('category_id')),
            (bool) $target => Category::where('status', 'active')->where('name', $target)->first(),
            default => null,
        };
        $exam = $this->engine->dailyQuiz($category);
        if (! $exam) {
            return $this->success(null, 'No quiz today');
        }
        $attempt = $request->user() ? $exam->attempts()->where('user_id', $request->user()->id)->first() : null;
        $attempt = $attempt ? $this->engine->settle($attempt) : null;

        return $this->success([...$this->present($exam->loadCount('questions'), $request->user()), 'category_id' => $exam->category_id, 'attempt' => $attempt?->only('id', 'status', 'score', 'max_score')]);
    }

    public function start(Request $request, Exam $exam)
    {
        return $this->success(['attempt_id' => $this->engine->start($exam, $request->user())->id], 'Test started');
    }

    /** The question paper while running (no answers in it); the full review once submitted. */
    public function attempt(Request $request, ExamAttempt $attempt)
    {
        $this->own($request, $attempt);
        $attempt = $this->engine->settle($attempt);
        $done = $attempt->status === 'submitted';
        $questions = Question::withTrashed()->findMany(collect($attempt->paper)->pluck('id'))->keyBy('id');
        $answers = $attempt->answers()->get()->keyBy('question_id');

        $paper = collect($attempt->paper)->map(function ($slot) use ($questions, $answers, $done) {
            $q = $questions[$slot['id']];
            $a = $answers->get($q->id);
            $texts = collect($q->options ?? [])->pluck('text', 'key');

            return [
                ...$q->only('id', 'type', 'subject', 'topic', 'passage', 'body', 'source'),
                'translations' => (object) $q->visibleTranslations($done),
                'options' => collect($slot['options'])->map(fn ($k) => ['key' => $k, 'text' => $texts[$k] ?? '']),
                'answer' => $a?->answer, 'marked' => (bool) $a?->marked, 'seconds' => (int) $a?->seconds,
                ...($done ? ['correct' => $q->correct, 'explanation' => $q->explanation, 'is_correct' => $a?->is_correct, 'marks' => (float) ($a?->marks ?? 0)] : []),
            ];
        });
        $exam = $attempt->exam;

        return $this->success([
            'id' => $attempt->id, 'status' => $attempt->status, 'exam' => $exam->only('id', 'title', 'slug', 'kind', 'marks_correct', 'marks_wrong', 'duration_minutes'),
            'seconds_left' => $done ? 0 : max(0, (int) now()->diffInSeconds($attempt->ends_at, false)),
            'questions' => $paper,
            ...($done ? [
                'result' => [
                    ...$attempt->only('score', 'max_score', 'correct', 'wrong', 'skipped', 'started_at', 'submitted_at'),
                    'accuracy' => $attempt->correct + $attempt->wrong ? round($attempt->correct / ($attempt->correct + $attempt->wrong) * 100, 1) : null,
                    'seconds_taken' => (int) $attempt->started_at->diffInSeconds($attempt->submitted_at),
                    'subjects' => $paper->groupBy('subject')->map(fn ($g, $s) => ['subject' => $s, 'total' => $g->count(), 'correct' => $g->where('is_correct', true)->count(), 'wrong' => $g->filter(fn ($q) => $q['is_correct'] === false)->count(), 'seconds' => $g->sum('seconds')])->values(),
                    ...$this->engine->standing($attempt),
                ],
            ] : []),
        ]);
    }

    public function answer(Request $request, ExamAttempt $attempt)
    {
        $this->own($request, $attempt);
        $data = $request->validate([
            'question_id' => 'required|integer', 'answer' => 'nullable|array|max:10', 'answer.*' => 'string|max:200',
            'marked' => 'required|boolean', 'seconds' => 'required|integer|min:0|max:36000',
        ]);
        $this->engine->saveAnswer($attempt, $data['question_id'], $data['answer'] ?? null, $data['marked'], $data['seconds']);

        return $this->success(['seconds_left' => max(0, (int) now()->diffInSeconds($attempt->ends_at, false))]);
    }

    public function submit(Request $request, ExamAttempt $attempt)
    {
        $this->own($request, $attempt);
        $this->engine->submit($attempt);

        return $this->success(null, 'Test submitted');
    }

    public function history(Request $request)
    {
        $page = ExamAttempt::where('user_id', $request->user()->id)->with('exam:id,title,slug,kind')->latest('id')->paginate(15);

        return $this->success($page->through(fn ($a) => $this->engine->settle($a))->through(fn ($a) => [
            ...$a->only('id', 'status', 'score', 'max_score', 'correct', 'wrong', 'skipped', 'started_at', 'submitted_at'), 'title' => $a->exam->title, 'kind' => $a->exam->kind,
        ]));
    }

    public function leaderboard(Request $request)
    {
        $period = $request->validate(['period' => 'nullable|in:week,month,all'])['period'] ?? 'week';
        $today = Progress::today();
        $from = match ($period) {
            'week' => $today->startOfWeek(), 'month' => $today->startOfMonth(), default => null,
        };
        $totals = DB::table('xp_events')->join('users', 'users.id', '=', 'xp_events.user_id')
            ->leftJoin('student_profiles', 'student_profiles.user_id', '=', 'users.id')
            ->where('users.status', 'active')->whereNull('users.deleted_at')
            ->where(fn ($q) => $q->whereNull('student_profiles.id')->orWhere('student_profiles.show_on_leaderboard', true))
            ->when($from, fn ($q) => $q->where('xp_events.created_at', '>=', $from->utc()))
            ->groupBy('users.id')->selectRaw('users.id as user_id, SUM(xp_events.points) as xp')->orderByDesc('xp')->orderBy('users.id')->limit(500)->get();
        $users = User::with('profile', 'staffRoles')->findMany($totals->take(20)->pluck('user_id'))->keyBy('id');
        $mine = $request->user() ? $totals->search(fn ($r) => (int) $r->user_id === $request->user()->id) : false;

        return $this->success([
            'top' => $totals->take(20)->values()->map(fn ($r, $i) => ['rank' => $i + 1, 'xp' => (int) $r->xp, 'user' => PublicUser::of($users[$r->user_id])]),
            'me' => $mine === false ? null : ['rank' => $mine + 1, 'xp' => (int) $totals[$mine]->xp],
        ]);
    }

    private function own(Request $request, ExamAttempt $attempt): void
    {
        abort_unless($attempt->user_id === $request->user()->id, 404);
    }

    private function present(Exam $e, ?User $user): array
    {
        return [
            ...$e->only('id', 'title', 'slug', 'kind', 'subject', 'difficulty', 'duration_minutes', 'marks_correct', 'marks_wrong', 'max_attempts', 'opens_at', 'closes_at', 'questions_count'),
            'category' => $e->category?->name, 'is_free' => ! $e->product_id, 'unlocked' => $this->engine->isUnlocked($e, $user),
            'product' => $e->product?->only('slug', 'name', 'price', 'currency'),
        ];
    }
}
