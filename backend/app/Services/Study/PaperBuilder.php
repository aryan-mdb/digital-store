<?php

namespace App\Services\Study;

use App\Models\Category;
use App\Models\Exam;
use App\Models\Question;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Chooses questions in the proportions of the official exam pattern. */
class PaperBuilder
{
    public function __construct(private readonly QuestionMaker $maker)
    {
    }

    /** Shares $count between subjects by weight, so the parts always add up to $count. */
    public static function split(array $weights, int $count): array
    {
        $total = array_sum($weights);
        $exact = array_map(fn ($w) => $w * $count / $total, $weights);
        $parts = array_map(fn ($n) => (int) floor($n), $exact);
        $left = collect($exact)->map(fn ($n, $s) => $n - $parts[$s])->sortDesc()->keys()->take($count - array_sum($parts));
        foreach ($left as $subject) {
            $parts[$subject]++;
        }

        return array_filter($parts);
    }

    /**
     * Question ids for one paper: unused ones first, then new maths and reasoning, then the least recently used.
     *
     * @param  Collection<int, int>  $used  question ids already seen, most recent first
     */
    public function pick(Category $category, int $count, Collection $used, bool $daily = false): array
    {
        $ids = [];
        foreach (self::split($category->pattern['subjects'], $count) as $subject => $need) {
            $bank = Question::where('category_id', $category->id)->where('subject', $subject)->when($daily, fn ($q) => $q->where('in_daily_pool', true))->pluck('id');
            $chosen = $bank->diff($used)->shuffle()->take($need);
            if ($chosen->count() < $need) { // makes nothing for a subject it does not know
                $chosen = $chosen->concat($this->maker->create($subject, $need - $chosen->count(), $category->id));
            }
            if ($chosen->count() < $need) {
                $chosen = $chosen->concat($used->reverse()->intersect($bank)->diff($chosen)->take($need - $chosen->count()));
            }
            $ids = [...$ids, ...$chosen];
        }

        return array_values($ids);
    }

    /** Question ids used in this exam's daily quizzes (or in its mock tests), most recent first. */
    public function used(?int $categoryId, bool $daily): Collection
    {
        return DB::table('exam_questions')->join('exams', 'exams.id', '=', 'exam_questions.exam_id')->whereNull('exams.deleted_at')
            ->where('exams.kind', $daily ? '=' : '!=', 'daily')
            ->when($categoryId, fn ($q) => $q->where('exams.category_id', $categoryId), fn ($q) => $q->whereNull('exams.category_id'))
            ->orderByDesc('exams.id')->pluck('question_id')->unique()->values();
    }

    /** A full mock in the official pattern. It starts as a draft so staff can check it first. */
    public function mock(Category $category, User $author, ?string $title = null, bool $publish = false): Exam
    {
        $p = $category->pattern;

        return DB::transaction(function () use ($category, $author, $title, $publish, $p) {
            $ids = $this->pick($category, array_sum($p['subjects']), $this->used($category->id, false));
            $number = Exam::withTrashed()->where('category_id', $category->id)->where('title', 'like', $p['title'].' Mock %')->count() + 1;
            $title ??= "{$p['title']} Mock {$number}";
            $exam = Exam::create([
                'title' => $title, 'slug' => Str::slug($title).'-'.Str::lower(Str::random(5)), 'category_id' => $category->id, 'kind' => 'full', 'difficulty' => 'medium',
                'duration_minutes' => $p['minutes'], 'marks_correct' => $p['right'], 'marks_wrong' => $p['wrong'], 'instructions' => $p['instructions'] ?? null,
                'shuffle_questions' => false, 'shuffle_options' => true, 'is_published' => $publish, 'created_by' => $author->id,
            ]);
            $exam->questions()->attach(collect($ids)->mapWithKeys(fn ($id, $i) => [$id => ['position' => $i]])->all());

            return $exam;
        });
    }
}
