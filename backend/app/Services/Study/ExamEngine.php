<?php

namespace App\Services\Study;

use App\Models\AttemptAnswer;
use App\Models\Category;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\User;
use App\Services\Product\ProductAccess;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Runs exams. The clock and the marking live here: the browser only ever
 * sends chosen answers and is never told what is correct until the attempt ends.
 */
class ExamEngine
{
    /** Allowance for the last auto-save to travel. */
    private const GRACE_SECONDS = 5;

    public const DAILY_QUESTIONS = 5;

    /** Exams with an official pattern get a longer quiz, so every subject fits in. */
    public const PATTERN_QUESTIONS = 10;

    public function __construct(private readonly ProductAccess $access, private readonly Progress $progress, private readonly PaperBuilder $papers)
    {
    }

    public function isUnlocked(Exam $exam, ?User $user): bool
    {
        if (! $exam->product_id || ! $exam->product) {
            return ! $exam->product_id;
        }

        return $user && $this->access->canOpen($user, $exam->product);
    }

    /** Resumes the running attempt, or starts a new one. */
    public function start(Exam $exam, User $user): ExamAttempt
    {
        // One lock per student, so a double tap cannot open two attempts.
        return DB::transaction(function () use ($exam, $user) {
            User::whereKey($user->id)->lockForUpdate()->first();

            $running = $exam->attempts()->where('user_id', $user->id)->where('status', 'running')->first();
            if ($running) {
                $running = $this->settle($running);
                if ($running->status === 'running') {
                    return $running;
                }
            }

            $used = $exam->attempts()->where('user_id', $user->id)->count();
            $problem = match (true) {
                ! $exam->is_published => 'This test is not available.',
                (bool) $exam->opens_at?->isFuture() => 'This test has not opened yet.',
                (bool) $exam->closes_at?->isPast() => 'This test has closed.',
                ! $this->isUnlocked($exam, $user) => 'Buy the test series to attempt this test.',
                $exam->max_attempts && $used >= $exam->max_attempts => 'You have used all attempts for this test.',
                default => null,
            };
            if ($problem) {
                throw ValidationException::withMessages(['exam' => $problem]);
            }

            $questions = $exam->questions()->get();
            if ($questions->isEmpty()) {
                throw ValidationException::withMessages(['exam' => 'This test has no questions yet.']);
            }
            if ($exam->shuffle_questions) {
                $questions = $this->shuffleKeepingPassages($questions);
            }

            $endsAt = now()->addMinutes($exam->duration_minutes);

            return $exam->attempts()->create([
                'user_id' => $user->id,
                'paper' => $questions->map(function (Question $q) use ($exam) {
                    $keys = collect($q->options ?? [])->pluck('key');
                    // Assertion/match/true-false options read in a fixed order.
                    $shuffle = $exam->shuffle_options && in_array($q->type, ['single', 'multiple'], true);

                    return ['id' => $q->id, 'options' => ($shuffle ? $keys->shuffle() : $keys)->values()->all()];
                })->values()->all(),
                'started_at' => now(),
                'ends_at' => $exam->closes_at && $exam->closes_at->lt($endsAt) ? $exam->closes_at : $endsAt,
                'max_score' => $questions->count() * $exam->marks_correct,
            ]);
        });
    }

    public function saveAnswer(ExamAttempt $attempt, int $questionId, ?array $answer, bool $marked, int $seconds): void
    {
        if ($attempt->status !== 'running' || now()->gt($attempt->ends_at->copy()->addSeconds(self::GRACE_SECONDS))) {
            $this->settle($attempt);
            throw ValidationException::withMessages(['attempt' => 'Time is up. This test has been submitted.']);
        }
        if (! collect($attempt->paper)->contains('id', $questionId)) {
            throw ValidationException::withMessages(['question_id' => 'That question is not part of this test.']);
        }

        AttemptAnswer::updateOrCreate(
            ['attempt_id' => $attempt->id, 'question_id' => $questionId],
            ['answer' => $answer ?: null, 'marked' => $marked, 'seconds' => $seconds],
        );
    }

    /** Submits an attempt whose time has run out; otherwise returns it untouched. */
    public function settle(ExamAttempt $attempt): ExamAttempt
    {
        return $attempt->status === 'running' && now()->gt($attempt->ends_at->copy()->addSeconds(self::GRACE_SECONDS))
            ? $this->submit($attempt)
            : $attempt;
    }

    public function submit(ExamAttempt $attempt): ExamAttempt
    {
        return DB::transaction(function () use ($attempt) {
            $attempt = ExamAttempt::lockForUpdate()->findOrFail($attempt->id);
            if ($attempt->status !== 'running') {
                return $attempt;
            }

            $exam = $attempt->exam;
            $questions = Question::withTrashed()->findMany(collect($attempt->paper)->pluck('id'));
            $answers = $attempt->answers()->get()->keyBy('question_id');
            $totals = ['correct' => 0, 'wrong' => 0, 'skipped' => 0];
            $score = 0.0;

            foreach ($questions as $question) {
                $row = $answers->get($question->id);
                if (! $row || ! $row->answer) {
                    $totals['skipped']++;
                    continue;
                }
                $right = $this->isCorrect($question, $row->answer);
                $marks = $right ? $exam->marks_correct : -$exam->marks_wrong;
                $row->update(['is_correct' => $right, 'marks' => $marks]);
                $totals[$right ? 'correct' : 'wrong']++;
                $score += $marks;
            }

            $attempt->update([
                ...$totals,
                'status' => 'submitted',
                'score' => round($score, 2),
                'submitted_at' => now()->min($attempt->ends_at),
            ]);

            if ($totals['correct'] + $totals['wrong'] > 0) {
                $daily = $exam->kind === 'daily';
                $this->progress->award($attempt->user, 10 + $totals['correct'] * ($daily ? 2 : 1), $daily ? 'daily_quiz' : 'exam', $daily ? 'day-'.$exam->quiz_date->toDateString() : (string) $exam->id); // points for one daily quiz a day
            }

            return $attempt;
        });
    }

    public function isCorrect(Question $question, array $answer): bool
    {
        $correct = $question->correct;

        if (in_array($question->type, Question::CHOICE_TYPES, true)) {
            $given = array_unique(array_map('strval', $answer));
            $wanted = array_map('strval', $correct);
            sort($given);
            sort($wanted);

            return $given === $wanted;
        }

        $value = trim((string) ($answer[0] ?? ''));

        if ($question->type === 'numerical') {
            return is_numeric($value) && abs((float) $value - (float) $correct[0]) <= $question->tolerance + 1e-9;
        }

        $clean = fn ($text) => preg_replace('/\s+/', ' ', mb_strtolower(trim((string) $text)));

        $accepted = [...$correct, ...collect($question->translations ?? [])->pluck('answers')->flatten()->filter()];

        return in_array($clean($value), array_map($clean, $accepted), true);
    }

    /** Rank by best score per student. Percentile only once there are enough students for it to mean something. */
    public function standing(ExamAttempt $attempt): array
    {
        $best = ExamAttempt::where('exam_id', $attempt->exam_id)->where('status', 'submitted')
            ->groupBy('user_id')->selectRaw('user_id, MAX(score) as best')->pluck('best', 'user_id')->map(fn ($v) => (float) $v);
        $mine = $best[$attempt->user_id] ?? $attempt->score;
        $total = $best->count();
        $below = $best->filter(fn ($v) => $v < $mine)->count();

        return [
            'rank' => $best->filter(fn ($v) => $v > $mine)->count() + 1,
            'participants' => $total,
            'percentile' => $total >= 10 ? round($below / $total * 100, 1) : null,
        ];
    }

    /**
     * Today's quiz for an exam, created the first time anyone asks for it.
     * Without an exam, or for one with too few questions, it is the mixed quiz.
     */
    public function dailyQuiz(?Category $category = null): ?Exam
    {
        if ($category && Question::where('category_id', $category->id)->where('in_daily_pool', true)->count() < self::DAILY_QUESTIONS) {
            $category = null;
        }
        $today = Progress::today();
        $slug = 'daily-'.$today->toDateString().($category ? '-'.$category->slug : '');
        $find = fn () => Exam::where('slug', $slug)->first();

        if ($exam = $find()) {
            return $exam;
        }

        try {
            return DB::transaction(function () use ($today, $slug, $category) {
                $count = $category?->pattern ? self::PATTERN_QUESTIONS : self::DAILY_QUESTIONS;
                $used = $this->papers->used($category?->id, true);
                if ($category?->pattern) {
                    $ids = $this->papers->pick($category, $count, $used, true);
                } else {
                    $pool = Question::where('in_daily_pool', true)->when($category, fn ($q) => $q->where('category_id', $category->id), fn ($q) => $q->where('subject', '!=', 'Punjabi'))->pluck('id'); // the mixed quiz is for readers of every language
                    $ids = $pool->diff($used)->shuffle()->concat($used->reverse()->intersect($pool))->take($count)->values()->all();
                }
                if (! $ids) {
                    return null;
                }
                $exam = Exam::create([
                    'title' => ($category ? "{$category->name} " : '').'Daily Quiz · '.$today->format('j M Y'),
                    'slug' => $slug, 'category_id' => $category?->id,
                    'instructions' => 'One attempt a day.',
                    'kind' => 'daily', 'quiz_date' => $today->toDateString(), 'duration_minutes' => count($ids),
                    'marks_wrong' => $category?->pattern['wrong'] ?? 0, 'marks_correct' => $category?->pattern['right'] ?? 1,
                    'max_attempts' => 1, 'is_published' => true, 'closes_at' => $today->endOfDay()->utc(),
                ]);
                $exam->questions()->attach(collect($ids)->mapWithKeys(fn ($id, $i) => [$id => ['position' => $i]])->all());

                return $exam;
            });
        } catch (UniqueConstraintViolationException) {
            return $find(); // another request created it first
        }
    }

    private function shuffleKeepingPassages($questions)
    {
        return $questions->groupBy(fn ($q) => $q->passage ? 'p'.md5($q->passage) : 'q'.$q->id)->shuffle()->flatten(1);
    }
}
