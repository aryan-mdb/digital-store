<?php

namespace App\Services\Ai;

use App\Models\AiDraft;
use App\Models\Category;
use App\Models\Lesson;
use App\Models\Question;
use App\Services\Study\PaperBuilder;
use App\Services\Study\QuestionMaker;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Writes exam questions and lessons in English, Hindi and Punjabi. */
class Writer
{
    public const SOURCE = 'Written with AI';

    private const SYSTEM = <<<'TXT'
        You write study material for students in Punjab, India, who prepare for government exams (PSSSB, PPSC, SSC, Punjab Police) and school classes. Many are first-generation learners.
        Everything is written in three languages: English (en), Hindi in Devanagari (hi) and Punjabi in Gurmukhi (pa). Each version must say the same thing and read as natural, simple, everyday language, not a word-for-word translation. Keep names, numbers and formulas identical.
        Accuracy matters most: a student will learn exactly what you write. Use only facts you are sure of. Leave out anything that is disputed, that changes often (current office holders, latest records) or that you are unsure about, and choose another fact instead.
        Write your own questions and explanations. Do not copy from books, coaching sites or past papers, and do not claim that something was asked in a past exam.
        TXT;

    public function __construct(private readonly Claude $claude, private readonly PaperBuilder $papers)
    {
    }

    public function run(AiDraft $draft): void
    {
        $draft->update(['output' => $draft->kind === 'lesson' ? $this->lesson($draft->input) : $this->questions($draft->input), 'status' => 'ready', 'error' => null]);
    }

    private static function words(string $about = ''): array
    {
        return ['type' => 'object', 'additionalProperties' => false, 'required' => ['en', 'hi', 'pa'], 'properties' => ['en' => ['type' => 'string'], 'hi' => ['type' => 'string'], 'pa' => ['type' => 'string']], ...($about ? ['description' => $about] : [])];
    }

    private static function object(array $properties): array
    {
        return ['type' => 'object', 'additionalProperties' => false, 'required' => array_keys($properties), 'properties' => $properties];
    }

    private static function list(array $items, string $about): array
    {
        return ['type' => 'array', 'items' => $items, 'description' => $about];
    }

    /** @return array{questions: list<array>, dropped: int} */
    private function questions(array $in): array
    {
        $count = (int) $in['count'];
        $exam = $in['category_id'] ? Category::find($in['category_id'])?->name : null;
        $known = Question::where('subject', $in['subject'])->when($in['topic'] ?? null, fn ($q, $t) => $q->where('topic', $t))->latest('id')->limit(60)->pluck('body')->map(fn ($b) => '- '.Str::limit($b, 140))->implode("\n");
        $level = ['easy' => 'easy: one fact or one step', 'medium' => 'medium: the usual level of a clerk or constable exam', 'hard' => 'hard: two or three steps, or close options'][$in['difficulty']];

        $made = $this->claude->json(self::SYSTEM, "Write {$count} multiple-choice questions.\nSubject: {$in['subject']}\n".(($in['topic'] ?? null) ? "Topic: {$in['topic']}\n" : "Cover different topics of the subject.\n").($exam ? "Exam: {$exam}\n" : '')."Level: {$level}\n\n"
            .'Each question has exactly 4 different options and one that is clearly right. Wrong options should be believable mistakes. The options are shuffled later, so never refer to an option by its letter or position and do not use "all of these" or "none of these". The explanation says in one to three short sentences why the answer is right, with the working or a memory trick where that helps.'
            .($known ? "\n\nThese questions already exist. Ask about other facts:\n<existing_questions>\n{$known}\n</existing_questions>" : ''),
            self::object(['questions' => self::list(self::object([
                'topic' => ['type' => 'string', 'description' => 'Short topic name in English'],
                'question' => self::words(), 'options' => self::list(self::words(), 'Exactly 4 options'),
                'answer' => ['type' => 'integer', 'description' => 'Position of the right option, 0 to 3'], 'explanation' => self::words(),
            ]), "Exactly {$count} questions")]));

        $rows = collect($made['questions'] ?? [])->take($count)->filter(fn ($q) => count($q['options'] ?? []) === 4 && ($q['options'][$q['answer']] ?? null)
            && $this->filled([$q['question'], $q['explanation'], ...$q['options']])
            && count(array_unique(array_map(fn ($o) => mb_strtolower(trim($o['en'])), $q['options']))) === 4)
            ->map(function ($q) {
                $right = $q['options'][$q['answer']];
                shuffle($q['options']);
                $q['answer'] = array_search($right, $q['options'], true);

                return $q;
            })->values();
        if ($rows->isEmpty()) {
            throw new AiProblem('The AI did not give usable questions. Please try again.');
        }

        // A second reading that sees no answers. Where the two disagree, the question is thrown away.
        $sheet = $rows->map(fn ($q, $i) => ($i + 1).'. '.$q['question']['en']."\n".collect($q['options'])->map(fn ($o, $j) => "   {$j}) {$o['en']}")->implode("\n"))->implode("\n\n");
        $checked = $this->claude->json('You check exam questions for mistakes. Work out each answer yourself before you choose.', "Solve each question. Give the position of the right option (0 to 3). Give -1 if no option is right, if more than one is right, or if the fact is disputed or out of date.\n\n{$sheet}",
            self::object(['answers' => self::list(self::object(['number' => ['type' => 'integer'], 'answer' => ['type' => 'integer']]), 'One entry for every question')]), 16000);
        $solved = collect($checked['answers'] ?? [])->pluck('answer', 'number');
        $good = $rows->filter(fn ($q, $i) => $solved->get($i + 1) === $q['answer'])->values();
        if ($good->isEmpty()) {
            throw new AiProblem('No question passed the second check. Please try again.');
        }

        return ['questions' => $good->all(), 'dropped' => $count - $good->count()];
    }

    private function lesson(array $in): array
    {
        $level = [1 => 'Basic: start from zero, as if the student has never heard of the topic', 2 => 'Medium: the student knows the basics', 3 => 'Advanced: exam level, with the details that decide marks'][$in['level']];
        $made = $this->claude->json(self::SYSTEM, "Write one lesson that is read aloud slide by slide and also printed as notes.\nTopic: {$in['topic']}\nSubject: {$in['subject']}\nLevel: {$level}\n\n"
            .'Use 6 to 10 slides. Each slide has a short heading, 2 to 4 short lines of one or two sentences, 1 or 2 examples from daily life in Punjab or worked examples, and one line to remember (a trick, a rhyme or the key fact). Go from easy to difficult and explain every new word when it first appears. Finish with 5 quiz questions about what the slides taught, each with 4 options.',
            self::object([
                'title' => self::words('Short lesson title'),
                'slides' => self::list(self::object([
                    'emoji' => ['type' => 'string', 'description' => 'One emoji that fits the slide'], 'heading' => self::words(), 'lines' => self::list(self::words(), '2 to 4 lines'),
                    'examples' => self::list(self::words(), '1 or 2 examples'), 'remember' => self::words(),
                ]), '6 to 10 slides'),
                'quiz' => self::list(self::object(['question' => self::words(), 'options' => self::list(self::words(), 'Exactly 4 options'), 'answer' => ['type' => 'integer', 'description' => '0 to 3'], 'why' => self::words()]), '5 questions'),
            ]));

        $three = fn (array $w) => [$w['en'], $w['hi'], $w['pa']];
        $slides = collect($made['slides'] ?? [])->filter(fn ($s) => ! empty($s['lines']) && $this->filled([$s['heading'], ...$s['lines']]))->take(12)
            ->map(fn ($s) => ['a' => mb_substr($s['emoji'], 0, 8), 'h' => $three($s['heading']), 'l' => array_map($three, $s['lines']), 'x' => array_map($three, $s['examples']), 'k' => $three($s['remember'])])->values()->all();
        $quiz = collect($made['quiz'] ?? [])->filter(fn ($q) => count($q['options']) === 4 && isset($q['options'][$q['answer']]) && $this->filled([$q['question'], ...$q['options']]))
            ->map(fn ($q) => [$three($q['question']), array_map($three, $q['options']), $q['answer'], $three($q['why'])])->values()->all();
        if (count($slides) < 3 || ! $quiz || ! $this->filled([$made['title']])) {
            throw new AiProblem('The AI did not finish the lesson. Please try again.');
        }

        // The same shape as the built-in lessons (frontend/src/data/learn): text as [English, Hindi, Punjabi].
        return ['title' => $three($made['title']), 'slides' => $slides, 'quiz' => $quiz];
    }

    private function filled(array $texts): bool
    {
        return collect($texts)->every(fn ($t) => trim($t['en'] ?? '') !== '' && trim($t['hi'] ?? '') !== '' && trim($t['pa'] ?? '') !== '');
    }

    /**
     * @param  list<int>|null  $only  positions of the questions to keep; null for all
     * @return array{saved: int, lesson?: string}
     */
    public function publish(AiDraft $draft, ?array $only = null): array
    {
        return DB::transaction(function () use ($draft, $only) {
            $draft = AiDraft::lockForUpdate()->findOrFail($draft->id);
            if ($draft->status !== 'ready') {
                throw new AiProblem('This was already added.');
            }
            $draft->update(['status' => 'published']);
            if ($draft->kind === 'lesson') {
                $out = $draft->output;
                $lesson = Lesson::create([
                    'slug' => (Str::slug($out['title'][0]) ?: 'lesson').'-'.Str::lower(Str::random(5)), 'subject' => $draft->input['subject'], 'level' => $draft->input['level'],
                    'title' => $out['title'], 'content' => ['slides' => $out['slides'], 'quiz' => $out['quiz']], 'is_published' => true,
                ]);

                return ['saved' => 1, 'lesson' => $lesson->slug];
            }
            $rows = collect($draft->output['questions'])->when($only !== null, fn ($c) => $c->only($only));
            foreach ($rows as $q) {
                $keyed = fn (string $lang) => collect($q['options'])->mapWithKeys(fn ($o, $i) => [chr(65 + $i) => $o[$lang]])->all();
                Question::create([
                    'type' => 'single', 'category_id' => $draft->input['category_id'] ?? null, 'subject' => $draft->input['subject'], 'topic' => mb_substr($draft->input['topic'] ?? null ?: $q['topic'], 0, 160),
                    'difficulty' => $draft->input['difficulty'], 'source' => self::SOURCE, 'body' => $q['question']['en'], 'explanation' => $q['explanation']['en'],
                    'options' => collect($keyed('en'))->map(fn ($text, $key) => ['key' => $key, 'text' => $text])->values()->all(), 'correct' => [chr(65 + $q['answer'])],
                    'translations' => collect(Question::LANGUAGES)->mapWithKeys(fn ($l) => [$l => ['body' => $q['question'][$l], 'options' => $keyed($l), 'explanation' => $q['explanation'][$l]]])->all(),
                    'in_daily_pool' => true, 'created_by' => $draft->created_by,
                ]);
            }

            return ['saved' => $rows->count()];
        });
    }

    /** What the daily run should write: the subject whose unused questions run out first. */
    public function mostNeeded(int $count = 10): ?array
    {
        $needs = Category::where('status', 'active')->get()->flatMap(function ($c) {
            $fresh = Question::where('category_id', $c->id)->where('in_daily_pool', true)->whereNotIn('id', $this->papers->used($c->id, true))->selectRaw('subject, COUNT(*) as n')->groupBy('subject')->pluck('n', 'subject');
            $subjects = $c->pattern ? array_keys($c->pattern['subjects']) : Question::where('category_id', $c->id)->distinct()->pluck('subject')->all();

            return collect($subjects)->reject(fn ($s) => QuestionMaker::canMake($s) || $s === 'Punjabi') // sums and puzzles make themselves; Punjabi grammar does not translate
                ->map(fn ($s) => ['category_id' => $c->id, 'subject' => $s, 'left' => (int) ($fresh[$s] ?? 0)]);
        });
        $need = $needs->sortBy('left')->first();

        return $need ? ['category_id' => $need['category_id'], 'subject' => $need['subject'], 'topic' => null, 'difficulty' => 'medium', 'count' => $count] : null;
    }
}
