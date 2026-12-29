<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Doubt;
use App\Models\DoubtAnswer;
use App\Models\DoubtFollow;
use App\Models\Vote;
use App\Services\Study\Notifier;
use App\Services\Study\Progress;
use App\Support\ImageOptimizer;
use App\Support\Permissions;
use App\Support\PublicUser;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DoubtController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly Progress $progress, private readonly Notifier $notifier)
    {
    }

    public function index(Request $request)
    {
        $me = $request->user();
        $filter = (string) $request->string('filter', 'latest');
        $page = Doubt::with('user.profile', 'user.staffRoles', 'category')->withCount('answers', 'votes')
            ->when($request->filled('search'), fn ($q) => $q->where(fn ($q) => $q->whereLike('title', '%'.$request->string('search').'%')->orWhereLike('body', '%'.$request->string('search').'%')->orWhereLike('topic', '%'.$request->string('search').'%')))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->filled('subject'), fn ($q) => $q->where('subject', $request->string('subject')))
            ->when($filter === 'unanswered', fn ($q) => $q->doesntHave('answers'))
            ->when($filter === 'solved', fn ($q) => $q->whereNotNull('accepted_answer_id'))
            ->when($filter === 'mine' && $me, fn ($q) => $q->where('user_id', $me->id))
            ->when($filter === 'following' && $me, fn ($q) => $q->whereHas('follows', fn ($q) => $q->where('user_id', $me->id)))
            // Trending: most votes and answers among the last two weeks' doubts.
            ->when($filter === 'trending', fn ($q) => $q->where('created_at', '>', now()->subDays(14))->orderByDesc('votes_count')->orderByDesc('answers_count'))
            ->latest('id')->paginate(15);

        return $this->success($page->through(fn ($d) => $this->present($d)));
    }

    public function show(Request $request, Doubt $doubt)
    {
        $me = $request->user();
        Doubt::whereKey($doubt->id)->toBase()->increment('views');
        $doubt->load('user.profile', 'user.staffRoles', 'category')->loadCount('answers', 'votes');
        $answers = $doubt->answers()->with('user.profile', 'user.staffRoles', 'verifier:id,name', 'comments.user')->withCount('votes')->get()
            ->sortByDesc(fn ($a) => [$a->id === $doubt->accepted_answer_id, (bool) $a->verified_by, $a->votes_count, -$a->id])->values();
        $voted = fn (string $type, $ids) => $me ? Vote::where(['user_id' => $me->id, 'votable_type' => $type])->whereIn('votable_id', $ids)->pluck('votable_id')->all() : [];
        $votedAnswers = $voted('answer', $answers->pluck('id'));

        return $this->success([
            ...$this->present($doubt), 'body' => $doubt->body,
            'is_mine' => $me?->id === $doubt->user_id,
            'voted' => (bool) $voted('doubt', [$doubt->id]),
            'following' => $me ? $doubt->follows()->where('user_id', $me->id)->exists() : false,
            'answers' => $answers->map(fn ($a) => [
                ...$a->only('id', 'body', 'created_at', 'votes_count'), 'user' => PublicUser::of($a->user), 'is_mine' => $me?->id === $a->user_id,
                'accepted' => $a->id === $doubt->accepted_answer_id, 'verified_by' => $a->verifier?->name, 'voted' => in_array($a->id, $votedAnswers, true),
                'comments' => $a->comments->map(fn ($c) => ['id' => $c->id, 'body' => $c->body, 'by' => $c->user?->name ?? 'Deleted user', 'created_at' => $c->created_at]),
            ]),
        ]);
    }

    /** Existing doubts that share words with the title being typed. */
    public function similar(Request $request)
    {
        $words = collect(preg_split('/[^\p{L}\p{M}\p{N}]+/u', Str::lower((string) $request->string('title'))))->filter(fn ($w) => mb_strlen($w) > 3)->unique()->take(8)->values();
        if ($words->count() < 2) {
            return $this->success([]);
        }
        $rows = Doubt::where(fn ($q) => $words->each(fn ($w) => $q->orWhereLike('title', "%{$w}%")))->withCount('answers')->latest('id')->limit(200)->get(['id', 'title', 'accepted_answer_id']);

        return $this->success($rows->map(fn ($d) => ['id' => $d->id, 'title' => $d->title, 'answers_count' => $d->answers_count, 'solved' => (bool) $d->accepted_answer_id, 'hits' => $words->filter(fn ($w) => str_contains(Str::lower($d->title), $w))->count()])
            ->filter(fn ($d) => $d['hits'] >= max(2, (int) ceil($words->count() / 2)))->sortByDesc('hits')->take(5)->values());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'title' => 'required|string|min:10|max:250', 'body' => 'required|string|max:8000', 'category_id' => 'nullable|integer|exists:categories,id',
            'subject' => 'nullable|string|max:120', 'topic' => 'nullable|string|max:160', 'tags' => 'nullable|array|max:6', 'tags.*' => 'string|max:30',
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:6144',
        ]);
        unset($data['image']);
        if ($request->hasFile('image')) {
            [$data['image_data'], $data['image_mime']] = ImageOptimizer::fromUpload($request->file('image'), 1400);
        }
        $doubt = Doubt::create([...$data, 'user_id' => $request->user()->id]);
        DoubtFollow::create(['doubt_id' => $doubt->id, 'user_id' => $request->user()->id]);
        $this->progress->studied($request->user());

        return $this->success(['id' => $doubt->id], 'Question posted', 201);
    }

    public function image(Doubt $doubt)
    {
        abort_unless($doubt->image_data, 404);

        return response(base64_decode($doubt->image_data), 200, ['Content-Type' => $doubt->image_mime, 'Cache-Control' => 'public, max-age=86400', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function answer(Request $request, Doubt $doubt)
    {
        $me = $request->user();
        $answer = $doubt->answers()->create(['user_id' => $me->id, 'body' => $request->validate(['body' => 'required|string|min:2|max:8000'])['body']]);
        $this->progress->studied($me);

        foreach ($doubt->follows()->where('user_id', '!=', $me->id)->limit(500)->pluck('user_id') as $id) {
            $user = \App\Models\User::with('profile')->find($id);
            $user && $this->notifier->send($user, 'doubt', 'New answer', $doubt->title, "/doubts/{$doubt->id}", "doubt:{$doubt->id}");
        }

        return $this->success(['id' => $answer->id], 'Answer posted', 201);
    }

    public function comment(Request $request, DoubtAnswer $answer)
    {
        $answer->comments()->create(['user_id' => $request->user()->id, 'body' => $request->validate(['body' => 'required|string|max:1500'])['body']]);

        return $this->success(null, 'Comment added', 201);
    }

    public function vote(Request $request)
    {
        $data = $request->validate(['type' => 'required|in:doubt,answer', 'id' => 'required|integer']);
        $target = $data['type'] === 'doubt' ? Doubt::findOrFail($data['id']) : DoubtAnswer::findOrFail($data['id']);
        $me = $request->user();
        if ($target->user_id === $me->id) {
            return $this->error('You cannot vote for your own post.');
        }
        $removed = $target->votes()->where('user_id', $me->id)->delete();
        $removed || $target->votes()->create(['user_id' => $me->id]);

        if ($data['type'] === 'answer' && $target->user) {
            $ref = "{$target->id}:{$me->id}";
            $removed ? $this->progress->revoke($target->user, 'answer_upvote', $ref) : \App\Models\XpEvent::firstOrCreate(['user_id' => $target->user_id, 'reason' => 'answer_upvote', 'ref' => $ref], ['points' => 2]);
        }

        return $this->success(['voted' => ! $removed, 'count' => $target->votes()->count()]);
    }

    public function accept(Request $request, DoubtAnswer $answer)
    {
        $doubt = $answer->doubt;
        abort_unless($doubt?->user_id === $request->user()->id, 403);
        $previous = $doubt->accepted_answer_id ? DoubtAnswer::find($doubt->accepted_answer_id) : null;
        $undo = $previous?->id === $answer->id;
        $doubt->update(['accepted_answer_id' => $undo ? null : $answer->id]);

        if ($previous?->user) {
            $this->progress->revoke($previous->user, 'answer_accepted', (string) $previous->id);
        }
        // Accepting your own answer is fine but earns nothing.
        if (! $undo && $answer->user && $answer->user_id !== $doubt->user_id) {
            \App\Models\XpEvent::firstOrCreate(['user_id' => $answer->user_id, 'reason' => 'answer_accepted', 'ref' => (string) $answer->id], ['points' => 15]);
            $this->notifier->send($answer->user, 'doubt', 'Your answer was accepted', $doubt->title, "/doubts/{$doubt->id}", "accepted:{$answer->id}");
        }

        return $this->success(['accepted' => ! $undo]);
    }

    public function verify(Request $request, DoubtAnswer $answer)
    {
        abort_unless($request->user()->hasPermission(Permissions::DOUBTS_VERIFY), 403);
        $answer->update(['verified_by' => $answer->verified_by ? null : $request->user()->id]);

        return $this->success(['verified' => (bool) $answer->verified_by]);
    }

    public function follow(Request $request, Doubt $doubt)
    {
        $removed = $doubt->follows()->where('user_id', $request->user()->id)->delete();
        $removed || $doubt->follows()->create(['user_id' => $request->user()->id]);

        return $this->success(['following' => ! $removed]);
    }

    public function destroy(Request $request, Doubt $doubt)
    {
        abort_unless($doubt->user_id === $request->user()->id, 403);
        $doubt->delete();

        return $this->success(null, 'Question removed');
    }

    public function destroyAnswer(Request $request, DoubtAnswer $answer)
    {
        abort_unless($answer->user_id === $request->user()->id, 403);
        Doubt::where('accepted_answer_id', $answer->id)->update(['accepted_answer_id' => null]);
        $this->progress->revoke($request->user(), 'answer_accepted', (string) $answer->id);
        $answer->delete();

        return $this->success(null, 'Answer removed');
    }

    private function present(Doubt $d): array
    {
        return [
            ...$d->only('id', 'title', 'subject', 'topic', 'views', 'created_at', 'answers_count', 'votes_count'), 'excerpt' => Str::limit($d->body, 180),
            'tags' => $d->tags ?? [], 'category' => $d->category?->name, 'solved' => (bool) $d->accepted_answer_id,
            'image_url' => $d->image_mime ? url("/api/doubts/{$d->id}/image") : null, 'user' => PublicUser::of($d->user),
        ];
    }
}
