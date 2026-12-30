<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\ExamAttempt;
use App\Models\ReadingProgress;
use App\Models\StudentProfile;
use App\Models\StudyTask;
use App\Models\UserBlock;
use App\Models\UserNotification;
use App\Models\XpEvent;
use App\Services\Product\ProductAccess;
use App\Services\Study\Progress;
use App\Support\ImageOptimizer;
use App\Support\PublicUser;
use App\Services\Study\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Study profile, devices, privacy, notifications, planner and the student dashboard. */
class AccountController extends Controller
{
    use ApiResponse;

    public function profile(Request $request)
    {
        $profile = StudentProfile::firstOrCreate(['user_id' => $request->user()->id])->refresh();

        return $this->success([
            ...$profile->only('language', 'target_exam', 'qualification', 'allow_messages', 'show_on_leaderboard'),
            'interests' => $profile->interests ?? [],
            'notification_prefs' => array_merge(Notifier::PREFS, $profile->notification_prefs ?? []),
            'avatar_url' => $request->user()->avatarUrl(),
            'email_ready' => app(\App\Services\Notify\Emailer::class)->ready(),
        ]);
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'language' => 'sometimes|in:en,hi,pa',
            'target_exam' => 'nullable|string|max:120',
            'qualification' => 'nullable|string|max:120',
            'interests' => 'nullable|array|max:15',
            'interests.*' => 'string|max:60',
            'notification_prefs' => 'nullable|array:'.implode(',', array_keys(Notifier::PREFS)),
            'notification_prefs.*' => 'boolean',
            'allow_messages' => 'sometimes|boolean',
            'show_on_leaderboard' => 'sometimes|boolean',
        ]);
        StudentProfile::updateOrCreate(['user_id' => $request->user()->id], $data);

        return $this->profile($request);
    }

    public function avatar(Request $request)
    {
        // SVG is refused: it can carry scripts.
        $file = $request->validate(['avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120'])['avatar'];
        [$data, $mime] = ImageOptimizer::fromUpload($file, 256);
        StudentProfile::updateOrCreate(['user_id' => $request->user()->id], ['avatar_data' => $data, 'avatar_mime' => $mime]);
        $request->user()->unsetRelation('profile');

        return $this->profile($request);
    }

    public function devices(Request $request)
    {
        $current = $request->user()->currentAccessToken()->getKey();

        return $this->success($request->user()->tokens()->latest('last_used_at')->get()->map(fn ($t) => [
            'id' => $t->id, 'name' => $t->name, 'last_used_at' => $t->last_used_at, 'created_at' => $t->created_at, 'current' => $t->id === $current,
        ]));
    }

    public function revokeDevice(Request $request, int $token)
    {
        $request->user()->tokens()->whereKey($token)->delete();

        return $this->success(null, 'Signed out of that device');
    }

    /** Removes personal details for good; orders stay for accounting, under an anonymous name. */
    public function destroy(Request $request)
    {
        $user = $request->user();
        if ($user->isAdmin()) {
            return $this->error('Admin accounts cannot be deleted from here.', null, 403);
        }
        $request->validate(['confirm' => 'required|in:DELETE', 'password' => 'nullable|string']);
        // Google accounts have no known password, so a recent sign-in stands in for it.
        $recent = $user->currentAccessToken()->created_at?->gt(now()->subMinutes(15));
        if (! $recent && ! Hash::check((string) $request->input('password'), $user->password)) {
            return $this->error('Enter your password, or sign in again and retry within 15 minutes.');
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->profile()->delete();
            foreach (['reader_notes', 'reading_progress', 'study_tasks', 'user_notifications', 'push_subscriptions', 'cart_items', 'wishlist_items', 'user_blocks', 'content_access_logs'] as $table) {
                DB::table($table)->where('user_id', $user->id)->delete();
            }
            $user->forceFill(['name' => 'Deleted user', 'email' => null, 'phone' => null, 'google_id' => null, 'password' => Hash::make(Str::random(40)), 'status' => 'inactive', 'referral_code' => null])->save();
            $user->delete();
        });

        return $this->success(null, 'Your account has been deleted');
    }

    public function blocks(Request $request)
    {
        return $this->success(UserBlock::where('user_id', $request->user()->id)->with('blocked.profile', 'blocked.staffRoles')->get()->map(fn ($b) => PublicUser::of($b->blocked)));
    }

    public function toggleBlock(Request $request, int $user)
    {
        abort_if($user === $request->user()->id, 422);
        \App\Models\User::findOrFail($user);
        $row = ['user_id' => $request->user()->id, 'blocked_id' => $user];
        $removed = UserBlock::where($row)->delete();
        if (! $removed) {
            UserBlock::create($row);
        }

        return $this->success(['blocked' => ! $removed], $removed ? 'Unblocked' : 'Blocked');
    }

    public function notifications(Request $request)
    {
        $query = UserNotification::where('user_id', $request->user()->id);

        return $this->success([
            'unread' => (clone $query)->whereNull('read_at')->count(),
            'chats' => DB::table('conversation_users as cu')->join('conversations as c', 'c.id', '=', 'cu.conversation_id')->join('messages as m', 'm.conversation_id', '=', 'cu.conversation_id')
                ->where('cu.user_id', $request->user()->id)->where('cu.muted', false)->where('c.status', '!=', 'declined')->whereColumn('m.id', '>', 'cu.last_read_id')->where('m.user_id', '!=', $request->user()->id)->whereNull('m.removed_at')->distinct()->count('cu.conversation_id'),
            'cart' => DB::table('cart_items')->where('user_id', $request->user()->id)->count(),
            'items' => $query->latest()->limit(min(50, max(1, $request->integer('limit', 30))))->get(['id', 'type', 'title', 'body', 'link', 'read_at', 'created_at']),
        ]);
    }

    public function readNotifications(Request $request)
    {
        UserNotification::where('user_id', $request->user()->id)->whereNull('read_at')
            ->when($request->filled('id'), fn ($q) => $q->whereKey($request->integer('id')))->update(['read_at' => now()]);

        return $this->success();
    }

    public function tasks(Request $request)
    {
        return $this->success(StudyTask::where('user_id', $request->user()->id)
            ->where(fn ($q) => $q->whereNull('done_at')->orWhere('done_at', '>', now()->subDays(7)))
            ->orderByRaw('CASE WHEN done_at IS NULL THEN 0 ELSE 1 END')->orderByRaw('CASE WHEN due_on IS NULL THEN 1 ELSE 0 END')->orderBy('due_on')->limit(200)->get());
    }

    public function saveTask(Request $request)
    {
        $data = $request->validate(['title' => 'required|string|max:200', 'due_on' => 'nullable|date_format:Y-m-d']);

        return $this->success(StudyTask::create([...$data, 'user_id' => $request->user()->id]), 'Added', 201);
    }

    public function toggleTask(Request $request, StudyTask $task, Progress $progress)
    {
        abort_unless($task->user_id === $request->user()->id, 404);
        $task->update(['done_at' => $task->done_at ? null : now()]);
        if ($task->done_at) {
            $progress->studied($request->user());
        }

        return $this->success($task);
    }

    public function deleteTask(Request $request, StudyTask $task)
    {
        abort_unless($task->user_id === $request->user()->id, 404);
        $task->delete();

        return $this->success();
    }

    public function dashboard(Request $request, ProductAccess $access, Progress $progress)
    {
        $user = $request->user();
        $library = $access->library($user);
        $attempts = ExamAttempt::where('user_id', $user->id)->where('status', 'submitted')->with('exam:id,title,slug,kind')->latest('submitted_at')->get(['id', 'exam_id', 'score', 'max_score', 'correct', 'wrong', 'skipped', 'submitted_at']);
        $answered = $attempts->sum('correct') + $attempts->sum('wrong');
        $reading = ReadingProgress::where('user_id', $user->id)->whereIn('product_id', $library->pluck('product.id'))->with('product:id,name,slug')->latest('updated_at')->limit(3)->get();
        $today = Progress::today();
        $studied = DB::table('study_days')->where('user_id', $user->id)->where('day', '>=', $today->subDays(27)->toDateString())->pluck('day')->map(fn ($d) => substr((string) $d, 0, 10))->all();

        return $this->success([
            'streak' => $progress->streak($user),
            'xp' => (int) XpEvent::where('user_id', $user->id)->sum('points'),
            'library_count' => $library->count(),
            'tests_taken' => $attempts->count(),
            'accuracy' => $answered ? (int) round($attempts->sum('correct') / $answered * 100) : null,
            'open_doubts' => \App\Models\Doubt::where('user_id', $user->id)->whereNull('accepted_answer_id')->count(),
            'days' => collect(range(27, 0))->map(fn ($i) => ['day' => $d = $today->subDays($i)->toDateString(), 'studied' => in_array($d, $studied, true)]),
            'reading' => $reading->map(fn ($r) => ['product_id' => $r->product_id, 'name' => $r->product->name, 'page' => $r->page, 'total_pages' => $r->total_pages]),
            'recent_attempts' => $attempts->take(5)->map(fn ($a) => ['id' => $a->id, 'title' => $a->exam->title, 'score' => $a->score, 'max_score' => $a->max_score, 'submitted_at' => $a->submitted_at])->values(),
            'communities' => \App\Models\CommunityMember::where('user_id', $user->id)->where('status', 'active')->whereHas('community')->with('community:id,name,slug')->latest()->limit(5)->get()->map(fn ($m) => $m->community->only('id', 'name', 'slug')),
            'tasks' => StudyTask::where('user_id', $user->id)->whereNull('done_at')->orderByRaw('CASE WHEN due_on IS NULL THEN 1 ELSE 0 END')->orderBy('due_on')->limit(5)->get(),
            'recommended' => \App\Http\Resources\ProductResource::collection($this->recommended($user, $library->pluck('product.id')->all())),
        ]);
    }

    /** Same exam or subjects as the student's goal and library, best sellers first. */
    private function recommended($user, array $owned)
    {
        $target = $user->profile?->target_exam;
        $base = fn () => \App\Models\Product::where('status', 'active')->whereNotNull('type')->whereNotIn('id', $owned)->with('category')->withCount('orderItems')->orderByDesc('featured')->orderByDesc('order_items_count')->limit(4);
        $matched = $target ? $base()->whereHas('category', fn ($q) => $q->where('name', $target))->get() : collect();

        return $matched->concat($matched->count() < 4 ? $base()->whereNotIn('id', [...$owned, ...$matched->pluck('id')])->get() : [])->take(4)->values();
    }
}
