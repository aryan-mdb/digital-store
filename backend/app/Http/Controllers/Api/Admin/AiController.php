<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Jobs\WriteDraft;
use App\Models\AiDraft;
use App\Models\AuditLog;
use App\Models\Lesson;
use App\Models\Setting;
use App\Services\Ai\AiProblem;
use App\Services\Ai\Claude;
use App\Services\Ai\Writer;
use Illuminate\Http\Request;

/** The admin asks for questions or a lesson, reads what the AI wrote, and adds it to the site. */
class AiController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly Claude $ai)
    {
    }

    public function index()
    {
        AiDraft::where('status', 'working')->where('created_at', '<', now()->subMinutes(30))->update(['status' => 'failed', 'error' => 'This took too long. Please try again.']);

        return $this->success([
            'ready' => $this->ai->ready(), 'daily' => Setting::get('ai_daily', 'off'),
            'drafts' => AiDraft::latest('id')->limit(20)->get(['id', 'kind', 'status', 'input', 'error', 'created_at']),
            'lessons' => Lesson::latest('id')->limit(100)->get(['id', 'slug', 'title', 'subject', 'level', 'created_at']),
        ]);
    }

    public function questions(Request $request)
    {
        $data = $request->validate([
            'category_id' => 'nullable|integer|exists:categories,id', 'subject' => 'required|string|max:120', 'topic' => 'nullable|string|max:160',
            'difficulty' => 'required|in:easy,medium,hard', 'count' => 'required|integer|min:3|max:20',
        ]);

        return $this->start($request, 'questions', ['category_id' => null, 'topic' => null, ...$data]);
    }

    public function lesson(Request $request)
    {
        return $this->start($request, 'lesson', $request->validate(['topic' => 'required|string|min:3|max:200', 'subject' => 'required|string|max:120', 'level' => 'required|integer|in:1,2,3']));
    }

    private function start(Request $request, string $kind, array $input)
    {
        if (! $this->ai->ready()) {
            return $this->error('Add your AI key first.');
        }
        if (AiDraft::where('status', 'working')->where('created_at', '>', now()->subMinutes(30))->count() >= 3) {
            return $this->error('Three requests are already being written. Wait for one to finish.');
        }
        $draft = AiDraft::create(['kind' => $kind, 'status' => 'working', 'input' => $input, 'created_by' => $request->user()->id]);
        WriteDraft::dispatch($draft->id);

        return $this->success($draft->only('id', 'kind', 'status'), 'The AI has started writing', 202);
    }

    public function draft(AiDraft $draft)
    {
        return $this->success($draft);
    }

    public function publish(Request $request, AiDraft $draft, Writer $writer)
    {
        $only = $request->validate(['only' => 'nullable|array|max:20', 'only.*' => 'integer|min:0|max:19'])['only'] ?? null;
        try {
            $result = $writer->publish($draft, $only);
        } catch (AiProblem $e) {
            return $this->error($e->getMessage());
        }
        AuditLog::record('ai.published', "{$draft->kind} #{$draft->id}", $result);

        return $this->success($result, 'Added to the site');
    }

    public function discard(AiDraft $draft)
    {
        $draft->delete();

        return $this->success(null, 'Deleted');
    }

    public function deleteLesson(Lesson $lesson)
    {
        $lesson->delete();
        AuditLog::record('lesson.deleted', $lesson->slug);

        return $this->success(null, 'Lesson deleted');
    }

    public function daily(Request $request)
    {
        Setting::set('ai_daily', $request->validate(['mode' => 'required|in:off,draft,publish'])['mode']);

        return $this->success(['daily' => Setting::get('ai_daily')], 'Saved');
    }
}
