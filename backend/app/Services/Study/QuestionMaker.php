<?php

namespace App\Services\Study;

use App\Models\Question;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Writes new reasoning and maths questions with random numbers, in three languages.
 * Every answer is calculated here, so none of them needs an answer key.
 * Knowledge questions come from the list of facts in resources/study/facts.php, each asked once.
 */
class QuestionMaker
{
    public const REASONING = 'Logical Reasoning';
    public const MATHS = 'Numerical Ability';

    private const RECIPES = [
        self::REASONING => ['growingSeries', 'multiplySeries', 'coding', 'direction', 'rowPosition', 'letterPairs', 'oddOneOut', 'weekday'],
        self::MATHS => ['percentage', 'profit', 'average', 'ratio', 'interest', 'work', 'multiple', 'data'],
    ];

    public static function canMake(string $subject): bool
    {
        return isset(self::RECIPES[$subject]);
    }

    /** @return list<string> every subject this class can write for, without end or from facts */
    public static function subjects(): array
    {
        return [...array_keys(self::RECIPES), ...array_values(array_unique(array_column(self::facts(), 0)))];
    }

    private static function facts(): array
    {
        static $facts;

        return $facts ??= require resource_path('study/facts.php');
    }

    /** @return int[] ids of the new questions, spread across the kinds this subject has */
    public function create(string $subject, int $count, ?int $categoryId): array
    {
        $author = User::where('role', User::ROLE_ADMIN)->orderBy('id')->value('id');

        return array_map(fn ($q) => Question::create([...$q, 'category_id' => $categoryId, 'created_by' => $author])->id, $this->fresh($subject, $count, $categoryId));
    }

    /** New questions that this exam does not have yet. Nothing is saved. Fewer come back when the facts run out. */
    public function fresh(string $subject, int $count, ?int $categoryId): array
    {
        if (! self::canMake($subject)) {
            return $this->unusedFacts($subject, $categoryId)->shuffle()->take($count)->map(fn ($f) => $this->shape($subject, $this->fact(...$f)))->values()->all();
        }
        $new = [];
        for ($tries = 0; count($new) < $count && $tries < $count * 20; $tries++) {
            $queue = ($queue ?? []) ?: collect(self::RECIPES[$subject])->shuffle()->all();
            $made = $this->make($subject, array_pop($queue));
            if (! isset($new[$made['body']]) && ! Question::where('body', $made['body'])->where('category_id', $categoryId)->exists()) {
                $new[$made['body']] = $made;
            }
        }

        return array_values($new);
    }

    /** How many facts this exam has not asked yet. */
    public function factsLeft(string $subject, ?int $categoryId): int
    {
        return $this->unusedFacts($subject, $categoryId)->count();
    }

    /** @return Collection<int, array{array, int, bool}> table, row, and whether it is asked the other way round */
    private function unusedFacts(string $subject, ?int $categoryId): Collection
    {
        $all = collect(self::facts())->where(0, $subject)->flatMap(fn ($table) => collect($table[5])->keys()->crossJoin([false, true])->map(fn ($c) => [$table, ...$c]));
        if ($all->isEmpty()) {
            return $all;
        }
        $asked = Question::where('category_id', $categoryId)->where('subject', $subject)->pluck('body')->flip();

        return $all->reject(fn ($f) => $asked->has($this->fact(...$f)[3]['en'][0]))->values();
    }

    private function fact(array $table, int $row, bool $reverse): array
    {
        [, $topic, $level, $ask, $askBack, $pairs] = $table;
        $three = function (string $text) {
            $parts = explode('|', $text);

            return count($parts) === 3 ? $parts : [$text, $text, $text];
        };
        [$given, $answer] = $reverse ? [1, 0] : [0, 1];
        $x = $three($pairs[$row][$given]);
        $right = $three($pairs[$row][$answer]);
        $wrong = collect($pairs)->except($row)->shuffle()->take(3)->map(fn ($p) => $three($p[$answer]));
        $question = $three($reverse ? $askBack : $ask);
        $text = [];
        foreach (['en', 'hi', 'pa'] as $n => $lang) {
            $text[$lang] = [Str::ucfirst(str_replace('{x}', $x[$n], $question[$n])), Str::ucfirst("{$x[$n]}: {$right[$n]}.")];
        }

        return [$topic, $level, [$right, ...$wrong->values()], $text];
    }

    public function make(string $subject, string $recipe): array
    {
        return $this->shape($subject, $this->$recipe());
    }

    private function shape(string $subject, array $made): array
    {
        [$topic, $level, $options, $text] = $made;
        // $options: the right one first, each a string or [en, hi, pa]
        $options = collect($options)->map(fn ($o) => is_array($o) ? $o : [(string) $o, null, null])->unique(fn ($o) => $o[0])->take(4);
        $right = $options->first()[0];
        $options = $options->shuffle()->values();
        $letter = fn ($i) => chr(65 + $i);

        return [
            'type' => 'single', 'subject' => $subject, 'topic' => $topic, 'difficulty' => $level, 'source' => 'AB Study Hub practice',
            'body' => $text['en'][0], 'explanation' => $text['en'][1],
            'options' => $options->map(fn ($o, $i) => ['key' => $letter($i), 'text' => $o[0]])->all(),
            'correct' => [$letter($options->search(fn ($o) => $o[0] === $right))],
            'translations' => collect(['hi' => 1, 'pa' => 2])->map(fn ($n, $lang) => array_filter([
                'body' => $text[$lang][0], 'explanation' => $text[$lang][1],
                'options' => $options->mapWithKeys(fn ($o, $i) => [$letter($i) => $o[$n]])->filter()->all(),
            ]))->all(),
        ];
    }

    /** The answer followed by nearby wrong ones. */
    private function near(int $answer, int $step = 1): array
    {
        return [$answer, ...collect([-3, -2, -1, 1, 2, 3])->map(fn ($n) => $answer + $n * $step)->filter(fn ($n) => $n > 0)->shuffle()->take(3)];
    }

    private function unit(array $numbers, string $en, string $hi, string $pa): array
    {
        return array_map(fn ($n) => ["$n $en", "$n $hi", "$n $pa"], $numbers);
    }

    private function growingSeries(): array
    {
        [$n, $gap, $grow] = [random_int(3, 25), random_int(2, 9), random_int(2, 5)];
        for ($list = [$n], $i = 0; $i < 5; $i++) {
            $list[] = end($list) + $gap + $i * $grow;
        }
        $answer = array_pop($list);
        [$s, $last] = [implode(', ', $list), $gap + 4 * $grow];
        $why = end($list)." + {$last} = {$answer}.";

        return ['Series', 'medium', $this->near($answer, $grow), [
            'en' => ["Find the next number: {$s}, ?", "The gaps start at {$gap} and grow by {$grow} each time. {$why}"],
            'hi' => ["अगली संख्या ज्ञात कीजिए: {$s}, ?", "अंतर {$gap} से शुरू होकर हर बार {$grow} बढ़ता है। {$why}"],
            'pa' => ["ਅਗਲੀ ਸੰਖਿਆ ਪਤਾ ਕਰੋ: {$s}, ?", "ਅੰਤਰ {$gap} ਤੋਂ ਸ਼ੁਰੂ ਹੋ ਕੇ ਹਰ ਵਾਰ {$grow} ਵਧਦਾ ਹੈ। {$why}"],
        ]];
    }

    private function multiplySeries(): array
    {
        [$n, $times, $add] = [random_int(2, 9), random_int(2, 3), random_int(1, 5)];
        for ($list = [$n], $i = 0; $i < 4; $i++) {
            $list[] = end($list) * $times + $add;
        }
        $answer = array_pop($list);
        $s = implode(', ', $list);
        $why = end($list)." × {$times} + {$add} = {$answer}.";

        return ['Series', 'hard', $this->near($answer, $times + 1), [
            'en' => ["Find the next number: {$s}, ?", "Multiply by {$times} and add {$add}. {$why}"],
            'hi' => ["अगली संख्या ज्ञात कीजिए: {$s}, ?", "{$times} से गुणा करके {$add} जोड़ें। {$why}"],
            'pa' => ["ਅਗਲੀ ਸੰਖਿਆ ਪਤਾ ਕਰੋ: {$s}, ?", "{$times} ਨਾਲ ਗੁਣਾ ਕਰਕੇ {$add} ਜੋੜੋ। {$why}"],
        ]];
    }

    private function shift(string $word, int $by): string
    {
        return implode('', array_map(fn ($c) => chr((ord($c) - 65 + $by + 26) % 26 + 65), str_split($word)));
    }

    private function coding(): array
    {
        [$a, $b] = collect(['CLERK', 'PAPER', 'WATER', 'TRAIN', 'PLANT', 'HOUSE', 'RIVER', 'BREAD', 'LIGHT', 'STONE', 'CHAIR', 'MONEY', 'FIELD', 'NURSE'])->random(2)->values()->all();
        $by = collect([-3, -2, -1, 1, 2, 3])->random();
        $code = $this->shift($a, $by);
        $answer = $this->shift($b, $by);
        $sign = $by > 0 ? "+{$by}" : (string) $by;

        return ['Coding and decoding', 'medium', [$answer, $this->shift($b, $by + 1), $this->shift($b, -$by), strrev($answer), $this->shift($b, $by + 2)], [
            'en' => ["In a code, {$a} is written as {$code}. How is {$b} written?", "Each letter moves {$sign} places in the alphabet, so {$b} becomes {$answer}."],
            'hi' => ["एक कूट भाषा में {$a} को {$code} लिखा जाता है। {$b} को कैसे लिखा जाएगा?", "हर अक्षर वर्णमाला में {$sign} स्थान खिसकता है, इसलिए {$b} = {$answer}।"],
            'pa' => ["ਇੱਕ ਕੋਡ ਭਾਸ਼ਾ ਵਿੱਚ {$a} ਨੂੰ {$code} ਲਿਖਿਆ ਜਾਂਦਾ ਹੈ। {$b} ਨੂੰ ਕਿਵੇਂ ਲਿਖਿਆ ਜਾਵੇਗਾ?", "ਹਰ ਅੱਖਰ ਵਰਨਮਾਲਾ ਵਿੱਚ {$sign} ਥਾਂ ਖਿਸਕਦਾ ਹੈ, ਇਸ ਲਈ {$b} = {$answer}।"],
        ]];
    }

    private function direction(): array
    {
        [$x, $y, $z] = collect([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]])->random();
        [$en, $hi, $pa] = collect([['north', 'उत्तर', 'ਉੱਤਰ'], ['south', 'दक्षिण', 'ਦੱਖਣ']])->random();
        [$turn, $thi, $tpa] = collect([['right', 'दाएँ', 'ਸੱਜੇ'], ['left', 'बाएँ', 'ਖੱਬੇ']])->random();

        return ['Direction sense', 'medium', $this->unit([$z, $x + $y, $z + 2, $y - $x + $z + 3, $z + 1], 'km', 'किमी', 'ਕਿਮੀ'), [
            'en' => ["Harpreet walks {$x} km {$en}, turns {$turn} and walks {$y} km. How far is the starting point in a straight line?", "The path makes a right angle: √({$x}² + {$y}²) = {$z} km."],
            'hi' => ["हरप्रीत को {$x} किमी {$hi} की ओर चलकर, {$thi} मुड़कर {$y} किमी और चलना है। अंत में आरंभिक बिंदु से सीधी दूरी कितनी होगी?", "रास्ता समकोण बनाता है: √({$x}² + {$y}²) = {$z} किमी।"],
            'pa' => ["ਹਰਪ੍ਰੀਤ ਨੇ {$x} ਕਿਮੀ {$pa} ਵੱਲ ਚੱਲ ਕੇ, {$tpa} ਮੁੜ ਕੇ {$y} ਕਿਮੀ ਹੋਰ ਚੱਲਣਾ ਹੈ। ਅੰਤ ਵਿੱਚ ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਤੋਂ ਸਿੱਧੀ ਦੂਰੀ ਕਿੰਨੀ ਹੋਵੇਗੀ?", "ਰਸਤਾ ਸਮਕੋਣ ਬਣਾਉਂਦਾ ਹੈ: √({$x}² + {$y}²) = {$z} ਕਿਮੀ।"],
        ]];
    }

    private function rowPosition(): array
    {
        [$left, $right] = [random_int(8, 24), random_int(9, 25)];
        $total = $left + $right - 1;
        $why = "{$left} + {$right} − 1 = {$total}.";

        return ['Ranking', 'medium', [$total, $total + 1, $total - 1, $total + 2], [
            'en' => ["In a row, Simran is at place {$left} from the left end and place {$right} from the right end. How many people are in the row?", "Simran is counted from both ends, so take away one. {$why}"],
            'hi' => ["एक पंक्ति में सिमरन का स्थान बाएँ छोर से {$left} और दाएँ छोर से {$right} है। पंक्ति में कुल कितने लोग हैं?", "सिमरन की गिनती दोनों ओर से हुई है, इसलिए एक घटाएँ। {$why}"],
            'pa' => ["ਇੱਕ ਕਤਾਰ ਵਿੱਚ ਸਿਮਰਨ ਦਾ ਸਥਾਨ ਖੱਬੇ ਸਿਰੇ ਤੋਂ {$left} ਅਤੇ ਸੱਜੇ ਸਿਰੇ ਤੋਂ {$right} ਹੈ। ਕਤਾਰ ਵਿੱਚ ਕੁੱਲ ਕਿੰਨੇ ਲੋਕ ਹਨ?", "ਸਿਮਰਨ ਦੀ ਗਿਣਤੀ ਦੋਵੇਂ ਪਾਸਿਆਂ ਤੋਂ ਹੋਈ ਹੈ, ਇਸ ਲਈ ਇੱਕ ਘਟਾਓ। {$why}"],
        ]];
    }

    private function letterPairs(): array
    {
        $by = random_int(3, 7);
        [$a, $b] = collect(range(0, 16))->random(2)->values()->map(fn ($n) => chr(65 + $n).chr(67 + $n))->all();
        [$x, $answer] = [$this->shift($a, $by), $this->shift($b, $by)];

        return ['Analogy', 'medium', [$answer, $this->shift($b, $by + 1), $this->shift($b, $by - 1), $this->shift($b, $by + 2)], [
            'en' => ["{$a} : {$x} :: {$b} : ?", "Each letter moves {$by} places forward, so {$b} gives {$answer}."],
            'hi' => ["{$a} : {$x} :: {$b} : ? (संबंध पहचानिए)", "हर अक्षर {$by} स्थान आगे बढ़ता है, इसलिए {$b} से {$answer} मिलता है।"],
            'pa' => ["{$a} : {$x} :: {$b} : ? (ਸੰਬੰਧ ਪਛਾਣੋ)", "ਹਰ ਅੱਖਰ {$by} ਥਾਂ ਅੱਗੇ ਵਧਦਾ ਹੈ, ਇਸ ਲਈ {$b} ਤੋਂ {$answer} ਮਿਲਦਾ ਹੈ।"],
        ]];
    }

    private function oddOneOut(): array
    {
        if (random_int(0, 1)) {
            $odd = collect([51, 57, 87, 91, 119, 133])->random();
            $rest = collect([31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103])->random(3)->all();
            $factor = collect([3, 7])->first(fn ($f) => $odd % $f === 0);
            $why = ["{$odd} = {$factor} × ".($odd / $factor).'. The others are prime.', "{$odd} = {$factor} × ".($odd / $factor).'। बाकी अभाज्य संख्याएँ हैं।', "{$odd} = {$factor} × ".($odd / $factor).'। ਬਾਕੀ ਅਭਾਜ ਸੰਖਿਆਵਾਂ ਹਨ।'];
        } else {
            $odd = random_int(6, 19) ** 2 + collect([2, 3, 5])->random();
            $rest = collect(range(6, 20))->random(3)->map(fn ($n) => $n * $n)->all();
            $why = ["{$odd} is not a perfect square. The others are.", "{$odd} पूर्ण वर्ग नहीं है। बाकी सभी पूर्ण वर्ग हैं।", "{$odd} ਪੂਰਨ ਵਰਗ ਨਹੀਂ ਹੈ। ਬਾਕੀ ਸਾਰੇ ਪੂਰਨ ਵਰਗ ਹਨ।"];
        }
        $list = collect([$odd, ...$rest])->sort()->implode(', ');

        return ['Classification', 'medium', [$odd, ...$rest], [
            'en' => ["Find the odd one out: {$list}", $why[0]],
            'hi' => ["बेमेल संख्या चुनिए: {$list}", $why[1]],
            'pa' => ["ਬੇਮੇਲ ਸੰਖਿਆ ਚੁਣੋ: {$list}", $why[2]],
        ]];
    }

    private function weekday(): array
    {
        $days = [['Sunday', 'रविवार', 'ਐਤਵਾਰ'], ['Monday', 'सोमवार', 'ਸੋਮਵਾਰ'], ['Tuesday', 'मंगलवार', 'ਮੰਗਲਵਾਰ'], ['Wednesday', 'बुधवार', 'ਬੁੱਧਵਾਰ'], ['Thursday', 'गुरुवार', 'ਵੀਰਵਾਰ'], ['Friday', 'शुक्रवार', 'ਸ਼ੁੱਕਰਵਾਰ'], ['Saturday', 'शनिवार', 'ਸ਼ਨੀਵਾਰ']];
        do {
            $n = random_int(30, 120);
        } while ($n % 7 === 0);
        [$from, $left] = [random_int(0, 6), $n % 7];
        $to = ($from + $left) % 7;

        return ['Calendar', 'medium', [$days[$to], $days[($to + 1) % 7], $days[($to + 6) % 7], $days[($to + 3) % 7]], [
            'en' => ["If today is {$days[$from][0]}, which day will it be after {$n} days?", "{$n} ÷ 7 leaves {$left}. Count {$left} on from {$days[$from][0]}: {$days[$to][0]}."],
            'hi' => ["यदि आज {$days[$from][1]} है, तो {$n} दिन बाद कौन-सा दिन होगा?", "{$n} ÷ 7 में शेष {$left} है। {$days[$from][1]} से {$left} आगे गिनें: {$days[$to][1]}।"],
            'pa' => ["ਜੇ ਅੱਜ {$days[$from][2]} ਹੈ, ਤਾਂ {$n} ਦਿਨਾਂ ਬਾਅਦ ਕਿਹੜਾ ਦਿਨ ਹੋਵੇਗਾ?", "{$n} ÷ 7 ਵਿੱਚ ਬਾਕੀ {$left} ਹੈ। {$days[$from][2]} ਤੋਂ {$left} ਅੱਗੇ ਗਿਣੋ: {$days[$to][2]}।"],
        ]];
    }

    private function percentage(): array
    {
        [$pass, $total] = [random_int(11, 18) * 5, random_int(4, 24) * 20];
        $failed = $total - intdiv($total * $pass, 100);
        $why = "{$total} × ".(100 - $pass)." ÷ 100 = {$failed}.";

        return ['Percentage', 'medium', [$failed, $total - $failed, $failed + 5, $failed + 8, $failed + 11], [
            'en' => ["In a test, {$pass}% of {$total} candidates passed. How many failed?", (100 - $pass)."% failed. {$why}"],
            'hi' => ["एक परीक्षा में {$total} में से {$pass}% उम्मीदवार पास हुए। कितने फेल हुए?", (100 - $pass)."% फेल हुए। {$why}"],
            'pa' => ["ਇੱਕ ਪ੍ਰੀਖਿਆ ਵਿੱਚ {$total} ਵਿੱਚੋਂ {$pass}% ਉਮੀਦਵਾਰ ਪਾਸ ਹੋਏ। ਕਿੰਨੇ ਫ਼ੇਲ੍ਹ ਹੋਏ?", (100 - $pass)."% ਫ਼ੇਲ੍ਹ ਹੋਏ। {$why}"],
        ]];
    }

    private function profit(): array
    {
        [$cost, $rate] = [random_int(4, 30) * 100, random_int(2, 8) * 5];
        $gain = intdiv($cost * $rate, 100);
        $sale = $cost + $gain;
        $why = "₹{$gain} ÷ ₹{$cost} × 100 = {$rate}%.";

        return ['Profit and loss', 'medium', array_map(fn ($n) => "{$n}%", [$rate, $rate + 5, $rate - 4, $rate + 8]), [
            'en' => ["A shopkeeper buys an item for ₹{$cost} and sells it for ₹{$sale}. What is the profit percentage?", "Profit = ₹{$gain}. {$why}"],
            'hi' => ["एक दुकानदार ₹{$cost} में वस्तु खरीदकर ₹{$sale} में बेचता है। लाभ प्रतिशत कितना है?", "लाभ = ₹{$gain}। {$why}"],
            'pa' => ["ਇੱਕ ਦੁਕਾਨਦਾਰ ₹{$cost} ਵਿੱਚ ਚੀਜ਼ ਖਰੀਦ ਕੇ ₹{$sale} ਵਿੱਚ ਵੇਚਦਾ ਹੈ। ਲਾਭ ਪ੍ਰਤੀਸ਼ਤ ਕਿੰਨਾ ਹੈ?", "ਲਾਭ = ₹{$gain}। {$why}"],
        ]];
    }

    private function average(): array
    {
        [$n, $old, $rise] = [random_int(5, 12), random_int(20, 45), random_int(1, 4)];
        $answer = ($n + 1) * ($old + $rise) - $n * $old;
        $new = $old + $rise;
        $why = ($n + 1)." × {$new} − {$n} × {$old} = {$answer}.";

        return ['Average', 'hard', $this->near($answer, 2), [
            'en' => ["The average of {$n} numbers is {$old}. When one more number is added, the average becomes {$new}. What is the new number?", "New total minus old total: {$why}"],
            'hi' => ["{$n} संख्याओं का औसत {$old} है। एक और संख्या जोड़ने पर औसत {$new} हो जाता है। नई संख्या क्या है?", "नया योग घटा पुराना योग: {$why}"],
            'pa' => ["{$n} ਸੰਖਿਆਵਾਂ ਦੀ ਔਸਤ {$old} ਹੈ। ਇੱਕ ਹੋਰ ਸੰਖਿਆ ਜੋੜਨ ਤੇ ਔਸਤ {$new} ਹੋ ਜਾਂਦੀ ਹੈ। ਨਵੀਂ ਸੰਖਿਆ ਕੀ ਹੈ?", "ਨਵਾਂ ਜੋੜ ਘਟਾਓ ਪੁਰਾਣਾ ਜੋੜ: {$why}"],
        ]];
    }

    private function ratio(): array
    {
        [$a, $b] = collect([[2, 3], [3, 4], [3, 5], [4, 5], [5, 7], [2, 7]])->random();
        $part = random_int(4, 30) * 10;
        [$total, $big] = [($a + $b) * $part, $b * $part];
        $why = "₹{$total} × {$b}/".($a + $b)." = ₹{$big}.";

        return ['Ratio and proportion', 'medium', array_map(fn ($n) => "₹{$n}", [$big, $a * $part, $big + $part, $big - 10, $big + 20]), [
            'en' => ["₹{$total} is divided between two people in the ratio {$a} : {$b}. What is the larger share?", $why],
            'hi' => ["₹{$total} दो लोगों में {$a} : {$b} के अनुपात में बाँटे जाते हैं। बड़ा हिस्सा कितना है?", $why],
            'pa' => ["₹{$total} ਦੋ ਲੋਕਾਂ ਵਿੱਚ {$a} : {$b} ਦੇ ਅਨੁਪਾਤ ਵਿੱਚ ਵੰਡੇ ਜਾਂਦੇ ਹਨ। ਵੱਡਾ ਹਿੱਸਾ ਕਿੰਨਾ ਹੈ?", $why],
        ]];
    }

    private function interest(): array
    {
        [$p, $r, $t] = [random_int(2, 20) * 500, random_int(4, 12), random_int(2, 5)];
        $i = intdiv($p * $r * $t, 100);
        $why = "{$p} × {$r} × {$t} ÷ 100 = ₹{$i}.";

        return ['Simple interest', 'medium', array_map(fn ($n) => "₹{$n}", [$i, $i + intdiv($p * $t, 100), $i + intdiv($p, 50), $i - intdiv($p, 100), $i + 75]), [
            'en' => ["What is the simple interest on ₹{$p} at {$r}% a year for {$t} years?", $why],
            'hi' => ["₹{$p} पर {$r}% वार्षिक दर से {$t} वर्ष का साधारण ब्याज कितना है?", $why],
            'pa' => ["₹{$p} ਉੱਤੇ {$r}% ਸਾਲਾਨਾ ਦਰ ਨਾਲ {$t} ਸਾਲਾਂ ਦਾ ਸਧਾਰਨ ਵਿਆਜ ਕਿੰਨਾ ਹੈ?", $why],
        ]];
    }

    private function work(): array
    {
        [$a, $b, $both] = collect([[6, 3, 2], [12, 6, 4], [15, 10, 6], [20, 5, 4], [30, 20, 12], [24, 12, 8], [18, 9, 6], [45, 30, 18], [40, 24, 15], [36, 18, 12], [60, 40, 24], [35, 14, 10]])->random();
        $why = "1/{$a} + 1/{$b} = 1/{$both}.";

        return ['Time and work', 'medium', $this->unit([$both, intdiv($a + $b, 2) + 1, $both + 1, $both + 2, $both + 3], 'days', 'दिन', 'ਦਿਨ'), [
            'en' => ["A can finish a job in {$a} days and B in {$b} days. How long will they take together?", "Work done in one day: {$why}"],
            'hi' => ["A एक काम {$a} दिन में और B उसे {$b} दिन में पूरा करता है। दोनों मिलकर कितने दिन लेंगे?", "एक दिन का काम: {$why}"],
            'pa' => ["A ਇੱਕ ਕੰਮ {$a} ਦਿਨਾਂ ਵਿੱਚ ਅਤੇ B ਉਸਨੂੰ {$b} ਦਿਨਾਂ ਵਿੱਚ ਪੂਰਾ ਕਰਦਾ ਹੈ। ਦੋਵੇਂ ਮਿਲ ਕੇ ਕਿੰਨੇ ਦਿਨ ਲੈਣਗੇ?", "ਇੱਕ ਦਿਨ ਦਾ ਕੰਮ: {$why}"],
        ]];
    }

    private function multiple(): array
    {
        $gcd = function (int $a, int $b): int {
            while ($b) {
                [$a, $b] = [$b, $a % $b];
            }

            return $a;
        };
        do {
            [$a, $b] = [random_int(6, 18) * 2, random_int(6, 18) * 3];
            $lcm = intdiv($a * $b, $gcd($a, $b));
        } while ($a === $b || $lcm === max($a, $b) || $lcm > 600);
        $why = "LCM({$a}, {$b}) = {$lcm}.";

        return ['LCM and HCF', 'medium', $this->unit([$lcm, $lcm * 2, $a + $b, $lcm + $a, $lcm + $b], 'minutes', 'मिनट', 'ਮਿੰਟ'), [
            'en' => ["Two bells ring every {$a} and {$b} minutes. They ring together now. After how long will they next ring together?", $why],
            'hi' => ["दो घंटियाँ हर {$a} और {$b} मिनट पर बजती हैं। अभी दोनों साथ बजीं। अगली बार कितनी देर बाद साथ बजेंगी?", $why],
            'pa' => ["ਦੋ ਘੰਟੀਆਂ ਹਰ {$a} ਅਤੇ {$b} ਮਿੰਟ ਬਾਅਦ ਵੱਜਦੀਆਂ ਹਨ। ਹੁਣੇ ਦੋਵੇਂ ਇਕੱਠੀਆਂ ਵੱਜੀਆਂ। ਅਗਲੀ ਵਾਰ ਕਿੰਨੀ ਦੇਰ ਬਾਅਦ ਇਕੱਠੀਆਂ ਵੱਜਣਗੀਆਂ?", $why],
        ]];
    }

    private function data(): array
    {
        do {
            $n = collect(range(1, 5))->map(fn () => random_int(6, 24) * 5);
        } while ($n->sum() % 25 !== 0 || $n->unique()->count() < 5);
        [$list, $max, $avg] = [$n->implode(', '), $n->max(), intdiv($n->sum(), 5)];
        $answer = $max - $avg;
        $why = "{$max} − {$avg} = {$answer}.";

        return ['Data analysis', 'hard', [$answer, $answer + 5, $answer + 10, $max - $n->min(), $answer + 15], [
            'en' => ["An office issued these certificates from Monday to Friday: {$list}. By how many was the busiest day above the daily average?", "Average = {$n->sum()} ÷ 5 = {$avg}. {$why}"],
            'hi' => ["एक कार्यालय ने सोमवार से शुक्रवार तक इतने प्रमाणपत्र जारी किए: {$list}। सबसे व्यस्त दिन की संख्या दैनिक औसत से कितनी अधिक थी?", "औसत = {$n->sum()} ÷ 5 = {$avg}। {$why}"],
            'pa' => ["ਇੱਕ ਦਫ਼ਤਰ ਨੇ ਸੋਮਵਾਰ ਤੋਂ ਸ਼ੁੱਕਰਵਾਰ ਤੱਕ ਇੰਨੇ ਸਰਟੀਫਿਕੇਟ ਜਾਰੀ ਕੀਤੇ: {$list}। ਸਭ ਤੋਂ ਰੁੱਝੇ ਦਿਨ ਦੀ ਗਿਣਤੀ ਰੋਜ਼ਾਨਾ ਔਸਤ ਤੋਂ ਕਿੰਨੀ ਵੱਧ ਸੀ?", "ਔਸਤ = {$n->sum()} ÷ 5 = {$avg}। {$why}"],
        ]];
    }
}
