<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\ConversationUser;
use App\Models\Message;
use App\Models\User;
use App\Models\UserBlock;
use App\Services\Study\Notifier;
use App\Support\ImageOptimizer;
use App\Support\PublicUser;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * One-to-one and community chat. Clients poll messages() with the server time
 * of their last call, which also picks up edits, removals and reactions —
 * so a dropped connection catches up on the next poll.
 */
class ChatController extends Controller
{
    use ApiResponse;

    private const PAGE = 40;

    public const EMOJI = ['👍', '❤️', '😂', '🎉', '🙏', '💡'];

    public function __construct(private readonly Notifier $notifier)
    {
    }

    public function index(Request $request)
    {
        $me = $request->user();
        $rows = ConversationUser::where('user_id', $me->id)
            ->whereHas('conversation', fn ($q) => $q->where('status', '!=', 'declined'))
            ->with(['conversation.community:id,name,slug', 'conversation.lastMessage.user:id,name', 'conversation.participants' => fn ($q) => $q->where('user_id', '!=', $me->id)->limit(200), 'conversation.participants.user.profile', 'conversation.participants.user.staffRoles'])
            ->get();
        $unread = DB::table('conversation_users as cu')->join('messages as m', 'm.conversation_id', '=', 'cu.conversation_id')
            ->where('cu.user_id', $me->id)->whereColumn('m.id', '>', 'cu.last_read_id')->where('m.user_id', '!=', $me->id)->whereNull('m.removed_at')
            ->groupBy('cu.conversation_id')->selectRaw('cu.conversation_id, COUNT(*) as n')->pluck('n', 'conversation_id');

        return $this->success($rows->sortByDesc(fn ($r) => $r->conversation->last_message_at ?? $r->conversation->created_at)->values()->map(function ($r) use ($unread, $me) {
            $c = $r->conversation;
            $last = $c->lastMessage;

            return [
                'id' => $c->id, 'type' => $c->type, 'status' => $c->status, 'requested_by_me' => $c->requested_by === $me->id,
                'title' => $c->type === 'direct' ? ($c->participants->first()?->user?->name ?? 'Deleted user') : $c->community?->name,
                'peer' => $c->type === 'direct' ? PublicUser::of($c->participants->first()?->user) : null,
                'community_slug' => $c->community?->slug,
                'muted' => $r->muted, 'archived' => $r->archived, 'unread' => (int) ($unread[$c->id] ?? 0),
                'last' => $last ? ['text' => $last->removed_at ? 'Message removed' : ($last->body ?: '📎 '.$last->attachment_name), 'by' => $last->user_id === $me->id ? 'You' : $last->user?->name, 'at' => $last->created_at] : null,
            ];
        }));
    }

    /** Students you share a community with can be found by name; nobody else is listed. */
    public function people(Request $request)
    {
        $me = $request->user();
        $term = $request->validate(['search' => 'required|string|min:2|max:60'])['search'];
        $communities = DB::table('community_members')->where('user_id', $me->id)->where('status', 'active')->select('community_id');

        return $this->success(User::where('status', 'active')->whereKeyNot($me->id)->whereLike('name', "%{$term}%")
            ->whereIn('id', DB::table('community_members')->whereIn('community_id', $communities)->where('status', 'active')->select('user_id'))
            ->with('profile', 'staffRoles')->limit(15)->get()->map(fn ($u) => PublicUser::of($u)));
    }

    /** Opens the chat with someone. The first contact is a request they must accept. */
    public function direct(Request $request)
    {
        $me = $request->user();
        $peer = User::where('status', 'active')->findOrFail($request->validate(['user_id' => 'required|integer'])['user_id']);
        abort_if($peer->id === $me->id, 422);
        $key = min($me->id, $peer->id).':'.max($me->id, $peer->id);
        $chat = Conversation::where('direct_key', $key)->first();

        if (! $chat) {
            if (UserBlock::between($me->id, $peer->id) || $peer->profile?->allow_messages === false) {
                return $this->error('This student is not accepting messages.', null, 403);
            }
            $chat = DB::transaction(function () use ($key, $me, $peer) {
                $chat = Conversation::createOrFirst(['direct_key' => $key], ['type' => 'direct', 'requested_by' => $me->id, 'status' => 'pending']);
                foreach ([$me->id, $peer->id] as $id) {
                    $chat->participants()->firstOrCreate(['user_id' => $id]);
                }

                return $chat;
            });
            $this->notifier->send($peer, 'message', 'New message request', "{$me->name} wants to chat with you.", "/dashboard/messages/{$chat->id}", "chat:{$chat->id}");
        }

        return $this->success(['id' => $chat->id]);
    }

    public function respond(Request $request, Conversation $conversation)
    {
        $this->seat($request, $conversation);
        abort_unless($conversation->status === 'pending' && $conversation->requested_by !== $request->user()->id, 403);
        $conversation->update(['status' => $request->validate(['accept' => 'required|boolean'])['accept'] ? 'active' : 'declined']);

        return $this->success(['status' => $conversation->status]);
    }

    public function messages(Request $request, Conversation $conversation)
    {
        $seat = $this->seat($request, $conversation);
        $now = now();
        $query = $conversation->messages()->with('user.profile', 'user.staffRoles', 'replyTo.user:id,name', 'reactions');

        if ($request->filled('since')) {
            // One second of overlap: timestamps have second precision and clients merge by id.
            $rows = $query->where('updated_at', '>=', Carbon::parse($request->string('since'))->subSecond())->orderBy('id')->limit(200)->get();
        } else {
            $rows = $query->when($request->filled('before'), fn ($q) => $q->where('id', '<', $request->integer('before')))
                ->when($request->filled('search'), fn ($q) => $q->whereNull('removed_at')->whereLike('body', '%'.$request->string('search').'%'))
                ->when($request->boolean('pinned'), fn ($q) => $q->where('pinned', true)->whereNull('removed_at'))
                ->orderByDesc('id')->limit(self::PAGE)->get()->reverse()->values();
        }

        if (! $request->filled('before') && ! $request->filled('search') && ! $request->boolean('pinned') && $rows->isNotEmpty() && $rows->last()->id > $seat->last_read_id) {
            $seat->update(['last_read_id' => $rows->last()->id]);
        }
        $others = $conversation->participants()->where('user_id', '!=', $seat->user_id)->with('user:id,name')->limit(200)->get();

        return $this->success([
            'messages' => $rows->map(fn ($m) => $this->present($m, $seat->user_id)),
            'has_more' => ! $request->filled('since') && $rows->count() === self::PAGE,
            'server_time' => $now->toIso8601String(),
            'status' => $conversation->status,
            // For the ticks in one-to-one chats.
            'peer_read_id' => $conversation->type === 'direct' ? (int) $others->first()?->last_read_id : null,
            'typing' => $others->filter(fn ($p) => Cache::has("typing:{$conversation->id}:{$p->user_id}"))->map(fn ($p) => $p->user?->name)->filter()->take(3)->values(),
        ]);
    }

    public function send(Request $request, Conversation $conversation)
    {
        $seat = $this->seat($request, $conversation);
        $data = $request->validate([
            'body' => 'required_without:attachment|nullable|string|max:4000',
            'reply_to_id' => 'nullable|integer',
            'attachment' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:4096',
        ]);

        if ($conversation->type === 'direct') {
            $peer = $conversation->participants()->where('user_id', '!=', $seat->user_id)->first()?->user;
            if (! $peer || UserBlock::between($seat->user_id, $peer->id)) {
                return $this->error('You cannot message this student.', null, 403);
            }
            // Until the request is accepted, only one opening message may be sent.
            if ($conversation->status !== 'active' && ($conversation->status === 'declined' || $conversation->requested_by !== $seat->user_id || $conversation->messages()->exists())) {
                return $this->error('Wait for the message request to be accepted.', null, 403);
            }
        }

        $file = $request->file('attachment');
        $attachment = [];
        if ($file) {
            [$bytes, $mime] = str_starts_with((string) $file->getMimeType(), 'image/')
                ? ImageOptimizer::fromUpload($file, 1400) : [base64_encode($file->get()), 'application/pdf'];
            $attachment = ['attachment_name' => mb_substr(basename($file->getClientOriginalName()), 0, 200), 'attachment_mime' => $mime, 'attachment_data' => $bytes];
        }
        $reply = ! empty($data['reply_to_id']) ? $conversation->messages()->find($data['reply_to_id'])?->id : null;

        $message = $conversation->messages()->create(['user_id' => $seat->user_id, 'body' => $data['body'] ?? null, 'reply_to_id' => $reply, ...$attachment]);
        $conversation->update(['last_message_at' => now()]);
        $seat->update(['last_read_id' => $message->id]);
        Cache::forget("typing:{$conversation->id}:{$seat->user_id}");

        if (isset($peer) && ! $conversation->participants()->where('user_id', $peer->id)->value('muted')) {
            $this->notifier->send($peer, 'message', 'Message from '.$request->user()->name, $message->body ?: 'Sent an attachment', "/dashboard/messages/{$conversation->id}", "chat:{$conversation->id}");
        }

        return $this->success($this->present($message->load('user', 'replyTo.user', 'reactions'), $seat->user_id), 'Sent', 201);
    }

    public function edit(Request $request, Message $message)
    {
        $this->seat($request, $message->conversation);
        abort_unless($message->user_id === $request->user()->id && ! $message->removed_at, 403);
        if ($message->created_at->lt(now()->subMinutes(15))) {
            return $this->error('Messages can be edited for 15 minutes.');
        }
        $message->update(['body' => $request->validate(['body' => 'required|string|max:4000'])['body'], 'edited_at' => now()]);

        return $this->success($this->present($message, $request->user()->id));
    }

    public function remove(Request $request, Message $message)
    {
        $this->seat($request, $message->conversation);
        abort_unless($message->user_id === $request->user()->id || $this->canModerate($request, $message->conversation), 403);
        $message->update(['removed_at' => now(), 'body' => null, 'attachment_data' => null, 'attachment_name' => null, 'attachment_mime' => null, 'pinned' => false]);

        return $this->success($this->present($message, $request->user()->id));
    }

    public function react(Request $request, Message $message)
    {
        $this->seat($request, $message->conversation);
        abort_if((bool) $message->removed_at, 422);
        $row = ['user_id' => $request->user()->id, 'emoji' => $request->validate(['emoji' => 'required|in:'.implode(',', self::EMOJI)])['emoji']];
        if (! $message->reactions()->where($row)->delete()) {
            $message->reactions()->create($row);
        }
        $message->touch();

        return $this->success($this->present($message->load('reactions'), $request->user()->id));
    }

    public function pin(Request $request, Message $message)
    {
        $this->seat($request, $message->conversation);
        abort_unless($message->conversation->type === 'direct' || $this->canModerate($request, $message->conversation), 403);
        $message->update(['pinned' => ! $message->pinned]);

        return $this->success($this->present($message, $request->user()->id));
    }

    public function typing(Request $request, Conversation $conversation)
    {
        $seat = $this->seat($request, $conversation);
        Cache::put("typing:{$conversation->id}:{$seat->user_id}", 1, 6);

        return $this->success();
    }

    public function settings(Request $request, Conversation $conversation)
    {
        $seat = $this->seat($request, $conversation);
        $seat->update($request->validate(['muted' => 'sometimes|boolean', 'archived' => 'sometimes|boolean']));

        return $this->success($seat->only('muted', 'archived'));
    }

    public function attachment(Request $request, Message $message)
    {
        $this->seat($request, $message->conversation);
        abort_unless($message->attachment_data, 404);

        return response(base64_decode($message->attachment_data), 200, [
            'Content-Type' => $message->attachment_mime, 'Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** Every chat route passes through here: no seat in the conversation, no access. */
    private function seat(Request $request, Conversation $conversation): ConversationUser
    {
        return $conversation->participants()->where('user_id', $request->user()->id)->first() ?? abort(404);
    }

    private function canModerate(Request $request, Conversation $conversation): bool
    {
        return (bool) $conversation->community?->membershipOf($request->user())?->canModerate();
    }

    private function present(Message $m, int $me): array
    {
        return [
            ...$m->only('id', 'body', 'pinned', 'created_at', 'edited_at'),
            'removed' => (bool) $m->removed_at, 'mine' => $m->user_id === $me, 'user' => PublicUser::of($m->user),
            'reply_to' => $m->replyTo ? ['id' => $m->replyTo->id, 'body' => $m->replyTo->removed_at ? 'Message removed' : ($m->replyTo->body ?: '📎 '.$m->replyTo->attachment_name), 'by' => $m->replyTo->user?->name] : null,
            'attachment' => $m->attachment_mime ? ['name' => $m->attachment_name, 'mime' => $m->attachment_mime] : null,
            'reactions' => $m->reactions->groupBy('emoji')->map(fn ($g, $e) => ['emoji' => $e, 'count' => $g->count(), 'mine' => $g->contains('user_id', $me)])->values(),
        ];
    }
}
