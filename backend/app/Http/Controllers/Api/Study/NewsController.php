<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Lesson;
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
