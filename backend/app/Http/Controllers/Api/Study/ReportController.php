<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Comment;
use App\Models\Community;
use App\Models\CommunityPost;
use App\Models\ContactMessage;
use App\Models\Doubt;
use App\Models\DoubtAnswer;
use App\Models\Message;
use App\Models\ProductReview;
use App\Models\Report;
use App\Models\User;
use App\Services\Study\Notifier;
use Illuminate\Http\Request;

/** Reporting by users, and the moderators' queue. */
class ReportController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly Notifier $notifier)
    {
    }

    private const TYPES = [
        'doubt' => Doubt::class, 'answer' => DoubtAnswer::class, 'post' => CommunityPost::class, 'comment' => Comment::class,
        'message' => Message::class, 'community' => Community::class, 'review' => ProductReview::class, 'user' => User::class,
    ];

    public function store(Request $request)
    {
        $data = $request->validate([
            'type' => 'required|in:'.implode(',', array_keys(self::TYPES)), 'id' => 'required|integer',
            'reason' => 'required|in:spam,abuse,incorrect,inappropriate,copyright,other', 'details' => 'nullable|string|max:1000',
        ]);
        $target = self::TYPES[$data['type']]::findOrFail($data['id']);
        if ($target instanceof Message) {
            // Only people in the chat can see, and so report, its messages.
            abort_unless($target->conversation->participants()->where('user_id', $request->user()->id)->exists(), 404);
        }
        $report = Report::firstOrCreate(
            ['reportable_type' => $target->getMorphClass(), 'reportable_id' => $target->id, 'user_id' => $request->user()->id],
            ['reason' => $data['reason'], 'details' => $data['details'] ?? null],
        );

        $report->wasRecentlyCreated && $this->notifier->admins('New report', "Someone reported a {$data['type']}: {$data['reason']}.", '/admin/reports', "report:{$target->getMorphClass()}:{$target->id}");

        return $this->success(null, 'Thank you. Our moderators will review this.', 201);
    }

    public function contact(Request $request)
    {
        $message = ContactMessage::create($request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:200', 'subject' => 'required|string|max:200', 'body' => 'required|string|max:5000']));

        $this->notifier->admins("Message from {$message->name}", $message->subject, '/admin/inbox', "contact:{$message->id}");

        return $this->success(null, 'Message sent. We will reply by email.', 201);
    }

    public function queue(Request $request)
    {
        $page = Report::with('user:id,name', 'reportable')->where('status', $request->string('status', 'open'))->latest('id')->paginate(20);

        return $this->success($page->through(function ($r) {
            $t = $r->reportable;
            $author = $t instanceof User ? $t : ($t instanceof Community ? $t->owner : $t?->user);

            return [
                ...$r->only('id', 'reason', 'details', 'status', 'created_at'), 'type' => $r->reportable_type === User::class ? 'user' : $r->reportable_type,
                'reporter' => $r->user?->name, 'author' => $author?->only('id', 'name', 'status'),
                'content' => $t ? mb_substr((string) ($t->title ?? $t->name ?? '')."\n".($t->body ?? $t->description ?? ''), 0, 600) : null,
            ];
        }));
    }

    public function resolve(Request $request, Report $report)
    {
        $action = $request->validate(['action' => 'required|in:dismiss,remove,block_user'])['action'];
        $t = $report->reportable;

        if ($action === 'remove' && $t) {
            match (true) {
                $t instanceof User => abort(422, 'Block the user instead.'),
                $t instanceof Message => $t->update(['removed_at' => now(), 'body' => null, 'attachment_data' => null, 'attachment_mime' => null]),
                default => $t->delete(),
            };
        }
        if ($action === 'block_user') {
            $author = $t instanceof User ? $t : ($t instanceof Community ? $t->owner : $t?->user);
            if (! $author || $author->isAdmin()) {
                return $this->error('That account cannot be blocked from here.', null, 403);
            }
            $author->update(['status' => User::STATUS_BLOCKED]);
            $author->tokens()->delete();
        }

        // One decision settles every open report about the same item.
        Report::where(['reportable_type' => $report->reportable_type, 'reportable_id' => $report->reportable_id, 'status' => 'open'])
            ->update(['status' => $action === 'dismiss' ? 'dismissed' : 'actioned', 'handled_by' => $request->user()->id]);
        AuditLog::record("report.{$action}", "{$report->reportable_type} #{$report->reportable_id}");

        return $this->success(null, 'Report handled');
    }
}
