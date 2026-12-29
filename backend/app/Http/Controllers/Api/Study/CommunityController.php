<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\CommunityPost;
use App\Models\Conversation;
use App\Models\User;
use App\Services\Study\Notifier;
use App\Support\PublicUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CommunityController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly Notifier $notifier)
    {
    }

    /** Public and private communities are discoverable; invite-only ones only show to their members. */
    public function index(Request $request)
    {
        $user = $request->user();
        $page = Community::with('category')
            ->withCount(['members' => fn ($q) => $q->where('status', 'active')])
            ->when($request->boolean('mine') && $user, fn ($q) => $q->whereHas('members', fn ($q) => $q->where('user_id', $user->id)->where('status', 'active')),
                fn ($q) => $q->where(fn ($q) => $q->where('visibility', '!=', 'invite')->when($user, fn ($q) => $q->orWhereHas('members', fn ($q) => $q->where('user_id', $user->id)->where('status', 'active')))))
            ->when($request->filled('search'), fn ($q) => $q->whereLike('name', '%'.$request->string('search').'%'))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->orderByDesc('members_count')->orderBy('id')->paginate(12);
        $mine = $user ? CommunityMember::where('user_id', $user->id)->whereIn('community_id', $page->pluck('id'))->get()->keyBy('community_id') : collect();

        return $this->success($page->through(fn ($c) => $this->present($c, $mine->get($c->id))));
    }

    public function show(Request $request, Community $community)
    {
        $member = $community->membershipOf($request->user());
        abort_if($community->visibility === 'invite' && ! $member?->isActive() && ! $request->user()?->hasPermission('moderation.manage'), 404);
        $community->load('category', 'owner.profile', 'owner.staffRoles')->loadCount(['members' => fn ($q) => $q->where('status', 'active')]);

        return $this->success([
            ...$this->present($community, $member),
            'rules' => $community->rules,
            'owner' => PublicUser::of($community->owner),
            'join_code' => $member?->canModerate() ? $community->join_code : null,
            'conversation_id' => $member?->isActive() ? $community->conversation?->id : null,
            'pending_count' => $member?->canModerate() ? $community->members()->where('status', 'pending')->count() : 0,
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (Community::where('owner_id', $user->id)->count() >= 10 && ! $user->isAdmin()) {
            return $this->error('You can own up to 10 communities.');
        }
        $data = $this->rules($request);

        $community = DB::transaction(function () use ($data, $user) {
            $community = Community::create([...$data, 'owner_id' => $user->id, 'slug' => Str::slug($data['name']).'-'.Str::lower(Str::random(5)), 'join_code' => Str::upper(Str::random(8))]);
            $community->members()->create(['user_id' => $user->id, 'role' => 'owner']);
            $chat = Conversation::create(['type' => 'community', 'community_id' => $community->id]);
            $chat->participants()->create(['user_id' => $user->id]);

            return $community;
        });

        return $this->success($community->only('id', 'slug', 'name'), 'Community created', 201);
    }

    public function update(Request $request, Community $community)
    {
        abort_unless($community->membershipOf($request->user())?->role === 'owner', 403);
        $community->update($this->rules($request));

        return $this->show($request, $community);
    }

    public function destroy(Request $request, Community $community)
    {
        abort_unless($community->owner_id === $request->user()->id, 403);
        $community->conversation?->delete();
        $community->delete();

        return $this->success(null, 'Community deleted');
    }

    public function join(Request $request, Community $community)
    {
        if ($community->visibility === 'invite') {
            return $this->error('This community needs a join code.', null, 403);
        }

        return $this->admit($community, $request->user(), $community->visibility === 'public');
    }

    public function joinByCode(Request $request)
    {
        $community = Community::where('join_code', Str::upper(trim($request->validate(['code' => 'required|string|max:16'])['code'])))->first();

        return $community ? $this->admit($community, $request->user(), true) : $this->error('That join code is not valid.');
    }

    public function leave(Request $request, Community $community)
    {
        $member = $community->membershipOf($request->user());
        if ($member?->role === 'owner') {
            return $this->error('Owners cannot leave. Delete the community instead.');
        }
        if ($member && $member->status !== 'banned') {
            $member->delete();
            $this->removeFromChat($community, $request->user()->id);
        }

        return $this->success(null, 'You left the community');
    }

    public function members(Request $request, Community $community)
    {
        $me = $this->active($request, $community);
        $rows = $community->members()->with('user.profile', 'user.staffRoles')
            ->when(! $me->canModerate(), fn ($q) => $q->where('status', 'active'))
            ->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END")
            ->orderByRaw("CASE role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END")->orderBy('id')->paginate(50);

        return $this->success($rows->through(fn ($m) => ['id' => $m->id, 'role' => $m->role, 'status' => $m->status, 'user' => PublicUser::of($m->user)]));
    }

    public function manageMember(Request $request, Community $community, CommunityMember $member)
    {
        $me = $this->active($request, $community);
        abort_unless($me->canModerate() && $member->community_id === $community->id, 403);
        $action = $request->validate(['action' => 'required|in:approve,reject,remove,ban,make_moderator,make_member'])['action'];

        if ($member->role === 'owner' || (in_array($action, ['make_moderator', 'make_member'], true) || $member->role === 'moderator') && $me->role !== 'owner') {
            return $this->error('Only the owner can do that.', null, 403);
        }

        match ($action) {
            'approve' => $this->activate($community, $member),
            'reject', 'remove' => $member->delete(),
            'ban' => $member->update(['status' => 'banned', 'role' => 'member']),
            'make_moderator' => $member->update(['role' => 'moderator']),
            'make_member' => $member->update(['role' => 'member']),
        };
        if (in_array($action, ['reject', 'remove', 'ban'], true)) {
            $this->removeFromChat($community, $member->user_id);
        }

        return $this->success(null, 'Done');
    }

    public function posts(Request $request, Community $community)
    {
        $this->active($request, $community);
        $posts = $community->posts()->with('user.profile', 'user.staffRoles')->withCount('comments')
            ->when($request->filled('kind'), fn ($q) => $q->where('kind', $request->string('kind')))
            ->orderByDesc('pinned')->latest('id')->paginate(15);

        return $this->success($posts->through(fn ($p) => $this->presentPost($p)));
    }

    public function post(Request $request, Community $community)
    {
        $me = $this->active($request, $community);
        $data = $request->validate(['kind' => 'required|in:announcement,discussion,resource', 'title' => 'required|string|max:200', 'body' => 'required|string|max:8000']);
        if ($data['kind'] === 'announcement' && ! $me->canModerate()) {
            return $this->error('Only the owner and moderators can post announcements.', null, 403);
        }
        $post = $community->posts()->create([...$data, 'user_id' => $me->user_id]);

        if ($post->kind === 'announcement') {
            $community->members()->where('status', 'active')->where('user_id', '!=', $me->user_id)->with('user.profile')->chunkById(200, function ($members) use ($community, $post) {
                foreach ($members as $m) {
                    $m->user && $this->notifier->send($m->user, 'community', $community->name, $post->title, "/communities/{$community->slug}", "post:{$post->id}");
                }
            });
        }

        return $this->success($this->presentPost($post->load('user')->loadCount('comments')), 'Posted', 201);
    }

    public function showPost(Request $request, CommunityPost $post)
    {
        $this->active($request, $post->community);

        return $this->success([
            ...$this->presentPost($post->loadCount('comments')),
            'comments' => $post->comments()->with('user.profile', 'user.staffRoles')->oldest()->limit(300)->get()->map(fn ($c) => ['id' => $c->id, 'body' => $c->body, 'created_at' => $c->created_at, 'user' => PublicUser::of($c->user)]),
        ]);
    }

    public function comment(Request $request, CommunityPost $post)
    {
        $me = $this->active($request, $post->community);
        $post->comments()->create(['user_id' => $me->user_id, 'body' => $request->validate(['body' => 'required|string|max:3000'])['body']]);
        if ($post->user && $post->user_id !== $me->user_id) {
            $this->notifier->send($post->user, 'community', 'New comment on your post', $post->title, "/communities/{$post->community->slug}", "post-comment:{$post->id}");
        }

        return $this->showPost($request, $post);
    }

    public function pinPost(Request $request, CommunityPost $post)
    {
        abort_unless($this->active($request, $post->community)->canModerate(), 403);
        $post->update(['pinned' => ! $post->pinned]);

        return $this->success();
    }

    public function deletePost(Request $request, CommunityPost $post)
    {
        $me = $this->active($request, $post->community);
        abort_unless($post->user_id === $me->user_id || $me->canModerate(), 403);
        $post->delete();

        return $this->success(null, 'Post removed');
    }

    private function active(Request $request, ?Community $community): CommunityMember
    {
        abort_unless($community, 404);
        $member = $community->membershipOf($request->user());
        if (! $member?->isActive()) {
            abort(response()->json(['success' => false, 'message' => 'Join this community to see its posts.', 'errors' => null], 403));
        }

        return $member;
    }

    private function admit(Community $community, User $user, bool $immediately)
    {
        $member = $community->members()->firstOrCreate(['user_id' => $user->id], ['status' => 'pending']);
        if ($member->status === 'banned') {
            return $this->error('You cannot join this community.', null, 403);
        }
        if ($immediately && $member->status === 'pending') {
            $this->activate($community, $member, notify: false);
        } elseif ($member->wasRecentlyCreated && $community->owner) {
            $this->notifier->send($community->owner, 'community', 'New join request', "{$user->name} wants to join {$community->name}.", "/communities/{$community->slug}", "join:{$community->id}:{$user->id}");
        }

        return $this->success(['status' => $member->status, 'slug' => $community->slug], $member->status === 'active' ? 'Welcome to '.$community->name : 'Request sent. A moderator will review it.');
    }

    private function activate(Community $community, CommunityMember $member, bool $notify = true): void
    {
        $member->update(['status' => 'active']);
        $chat = $community->conversation;
        // Start at the newest message, so joining does not show the whole history as unread.
        $chat?->participants()->firstOrCreate(['user_id' => $member->user_id], ['last_read_id' => (int) $chat->messages()->max('id')]);
        if ($notify && $member->user) {
            $this->notifier->send($member->user, 'community', 'You are in!', "Your request to join {$community->name} was approved.", "/communities/{$community->slug}");
        }
    }

    private function removeFromChat(Community $community, int $userId): void
    {
        $community->conversation?->participants()->where('user_id', $userId)->delete();
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'name' => 'required|string|min:3|max:120', 'description' => 'nullable|string|max:2000', 'rules' => 'nullable|string|max:3000',
            'visibility' => 'required|in:public,private,invite', 'category_id' => 'nullable|integer|exists:categories,id',
        ]);
    }

    private function present(Community $c, ?CommunityMember $member): array
    {
        return [
            ...$c->only('id', 'name', 'slug', 'description', 'visibility', 'members_count', 'category_id'),
            'category' => $c->category?->name,
            'my_role' => $member?->isActive() ? $member->role : null,
            'my_status' => $member?->status,
        ];
    }

    private function presentPost(CommunityPost $p): array
    {
        return [...$p->only('id', 'kind', 'title', 'body', 'pinned', 'created_at', 'comments_count'), 'user' => PublicUser::of($p->user)];
    }
}
