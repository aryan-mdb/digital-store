<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Services\Study\CurrentAffairs;
use App\Services\Study\LessonPdf;
use App\Services\Study\OfficialUpdates;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Exam news and the lessons written in the admin panel. */
class NewsController extends Controller
{
    use ApiResponse;

    public function updates(Request $request, OfficialUpdates $updates)
    {
        $data = $request->validate([
            'kind' => 'nullable|in:answer_key,result,admit_card,exam_date,syllabus,recruitment,notice', 'board' => ['nullable', Rule::in(OfficialUpdates::boards())],
            'limit' => 'nullable|integer|min:1|max:60',
        ]);

        return $this->success($updates->latest((int) ($data['limit'] ?? 30), $data['kind'] ?? null, $data['board'] ?? null));
    }

    /** Current affairs: one month, or the newest. */
    public function affairs(Request $request, CurrentAffairs $affairs)
    {
        $data = $request->validate([
            'lang' => 'nullable|in:en,hi,pa', 'month' => ['nullable', 'regex:/^20\d\d-(0[1-9]|1[0-2])$/'], 'topic' => ['nullable', Rule::in(CurrentAffairs::TOPICS)], 'search' => 'nullable|string|max:80', 'limit' => 'nullable|integer|min:1|max:500', 'main' => 'nullable|boolean',
        ]);

        return $this->success($affairs->list($data['lang'] ?? 'en', $data['month'] ?? null, $data['topic'] ?? null, $data['search'] ?? null, (int) ($data['limit'] ?? 500), (bool) ($data['main'] ?? false)));
    }

    /** Boards that have not answered this server lately, for scripts/send-boards.php. */
    public function boards(OfficialUpdates $updates)
    {
        return $this->success($updates->waiting());
    }

    /** Takes a board's page from a computer the board does answer. Only the holder of the private key can send one. */
    public function receive(Request $request, OfficialUpdates $updates, string $board)
    {
        $page = $request->getContent();
        $time = (string) $request->header('X-Time');
        $signature = (string) base64_decode((string) $request->header('X-Signature'), true);
        $key = "-----BEGIN PUBLIC KEY-----\n".chunk_split((string) config('services.boards.public_key'), 64, "\n").'-----END PUBLIC KEY-----';
        $signed = ctype_digit($time) && abs(time() - (int) $time) < 300 && strlen($page) <= 5_000_000
            && openssl_verify("{$board}\n{$time}\n".hash('sha256', $page), $signature, $key, OPENSSL_ALGO_SHA256) === 1;
        if (! $signed || ! in_array($board, OfficialUpdates::boards(), true)) {
            return $this->error('Not accepted.', null, 403);
        }
        try {
            $updates->take($board, $page);
        } catch (\Throwable $e) {
            report($e);

            return $this->error('The page could not be read.');
        }

        return $this->success(null, 'Received');
    }

    public function lessons()
    {
        return $this->success(Lesson::where('is_published', true)->latest('id')->limit(200)->get(['id', 'slug', 'subject', 'level', 'title', 'created_at']));
    }

    public function lesson(Lesson $lesson)
    {
        abort_unless($lesson->is_published, 404);

        return $this->success([...$lesson->only('id', 'slug', 'subject', 'level', 'title'), ...$lesson->content]);
    }

    public function pdf(Request $request, Lesson $lesson, LessonPdf $pdf)
    {
        abort_unless($lesson->is_published, 404);
        $lang = $request->validate(['lang' => 'nullable|in:en,hi,pa'])['lang'] ?? 'en';

        return response($pdf->make($lesson, $lang), 200, [
            'Content-Type' => 'application/pdf', 'Content-Disposition' => "attachment; filename=\"{$lesson->slug}-{$lang}.pdf\"", 'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
