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
use App\Services\Study\QuestionMaker;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** The admin asks for questions or a lesson, reads what was written, and adds it to the site. Works with or without an AI key. */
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
            'makes' => QuestionMaker::subjects(),
            'drafts' => AiDraft::latest('id')->limit(20)->get(['id', 'kind', 'status', 'input', 'error', 'created_at']),
            'lessons' => Lesson::latest('id')->limit(100)->get(['id', 'slug', 'title', 'subject', 'level', 'created_at']),
        ]);
    }

    public function questions(Request $request)
    {
        return $this->start($request, 'questions', $this->input($request, 'questions'));
    }

    public function lesson(Request $request)
    {
        return $this->start($request, 'lesson', $this->input($request, 'lesson'));
    }

    private function input(Request $request, string $kind): array
    {
        return $kind === 'lesson'
            ? $request->validate(['topic' => 'required|string|min:3|max:200', 'subject' => 'required|string|max:120', 'level' => 'required|integer|in:1,2,3'])
            : ['category_id' => null, 'topic' => null, ...$request->validate([
                'category_id' => 'nullable|integer|exists:categories,id', 'subject' => 'required|string|max:120', 'topic' => 'nullable|string|max:160',
                'difficulty' => 'required|in:easy,medium,hard', 'count' => 'required|integer|min:3|max:20',
            ])];
    }

    /** Questions the site makes by itself. */
    public function make(Request $request, Writer $writer)
    {
        $in = $request->validate(['category_id' => 'nullable|integer|exists:categories,id', 'subject' => ['required', Rule::in(QuestionMaker::subjects())], 'count' => 'required|integer|min:3|max:20']);

        return $this->ready($request, 'questions', ['category_id' => null, 'topic' => null, 'by' => 'site', ...$in], fn ($in) => $writer->make($in));
    }

    /** The message to copy into a free chat app. */
    public function chatRequest(Request $request, Writer $writer)
    {
        $kind = $request->validate(['kind' => 'required|in:questions,lesson'])['kind'];

        return $this->success(['text' => $writer->chatRequest($kind, $this->input($request, $kind))]);
    }

    /** The answer copied back from the chat app. */
    public function chatAnswer(Request $request, Writer $writer)
    {
        ['kind' => $kind, 'answer' => $answer] = $request->validate(['kind' => 'required|in:questions,lesson', 'answer' => 'required|string|max:300000']);

        return $this->ready($request, $kind, ['by' => 'chat', ...$this->input($request, $kind)], fn ($in) => $writer->fromChat($kind, $in, $answer));
    }

    /** Job news becomes a filled banner form: at once with a key, else as a message for a chat app. */
    public function banner(Request $request, Writer $writer)
    {
        $about = $request->validate(['about' => 'required|string|min:5|max:20000'])['about'];
        try {
            return $this->success($this->ai->ready() ? ['banner' => $writer->banner($about)] : ['text' => $writer->bannerRequest($about)]);
        } catch (AiProblem $e) {
            return $this->error($e->getMessage());
        }
    }

    public function bannerAnswer(Request $request, Writer $writer)
    {
        try {
            return $this->success(['banner' => $writer->bannerFromChat($request->validate(['answer' => 'required|string|max:100000'])['answer'])]);
        } catch (AiProblem $e) {
            return $this->error($e->getMessage());
        }
    }

    private function ready(Request $request, string $kind, array $input, callable $write)
    {
        try {
            $output = $write($input);
        } catch (AiProblem $e) {
            return $this->error($e->getMessage());
        }
        $draft = AiDraft::create(['kind' => $kind, 'status' => 'ready', 'input' => $input, 'output' => $output, 'created_by' => $request->user()->id]);

        return $this->success($draft->only('id', 'kind', 'status'), 'Ready to check', 201);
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
