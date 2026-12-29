<?php

namespace Tests\Feature;

use App\Models\Community;
use App\Models\DoubtAnswer;
use App\Models\Message;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\StudyHubSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StudyCommunityTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $asha;
    private User $ravi;
    private User $outsider;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = User::factory()->create(['role' => 'admin']);
        [$this->asha, $this->ravi, $this->outsider] = User::factory(3)->create()->all();
        $this->seed(StudyHubSeeder::class);
    }

    private function community(string $visibility): Community
    {
        $slug = $this->actingAs($this->asha)->postJson('/api/communities', ['name' => 'Night Owls', 'visibility' => $visibility])->assertStatus(201)->json('data.slug');

        return Community::where('slug', $slug)->first();
    }

    public function test_private_community_needs_approval_and_hides_its_content(): void
    {
        $c = $this->community('private');
        $post = $this->postJson("/api/communities/{$c->id}/posts", ['kind' => 'discussion', 'title' => 'Secret plan', 'body' => 'x'])->assertStatus(201)->json('data.id');
        $chat = $c->conversation->id;

        $this->actingAs($this->ravi)->postJson("/api/communities/{$c->id}/join")->assertJsonPath('data.status', 'pending');
        foreach (["communities/{$c->id}/posts", "communities/{$c->id}/members", "posts/{$post}"] as $url) {
            $this->getJson("/api/{$url}")->assertStatus(403);
        }
        $this->getJson("/api/conversations/{$chat}/messages")->assertStatus(404);
        $this->getJson("/api/communities/{$c->slug}")->assertJsonPath('data.join_code', null)->assertJsonPath('data.conversation_id', null);

        $member = $c->members()->where('user_id', $this->ravi->id)->first();
        $this->patchJson("/api/communities/{$c->id}/members/{$member->id}", ['action' => 'approve'])->assertStatus(403);
        $this->actingAs($this->asha)->patchJson("/api/communities/{$c->id}/members/{$member->id}", ['action' => 'approve'])->assertOk();
        $this->actingAs($this->ravi)->getJson("/api/communities/{$c->id}/posts")->assertJsonPath('data.data.0.title', 'Secret plan');
        $this->getJson("/api/conversations/{$chat}/messages")->assertOk();
        $this->postJson("/api/communities/{$c->id}/posts", ['kind' => 'announcement', 'title' => 'Hi', 'body' => 'x'])->assertStatus(403);

        $this->actingAs($this->asha)->patchJson("/api/communities/{$c->id}/members/{$member->id}", ['action' => 'ban'])->assertOk();
        $this->actingAs($this->ravi)->getJson("/api/conversations/{$chat}/messages")->assertStatus(404);
        $this->postJson("/api/communities/{$c->id}/join")->assertStatus(403);
        $this->postJson("/api/communities/{$c->id}/leave");
        $this->postJson('/api/communities/join-by-code', ['code' => $c->join_code])->assertStatus(403);
    }

    public function test_invite_only_community_is_hidden_and_opens_with_its_code(): void
    {
        $c = $this->community('invite');
        $this->actingAs($this->ravi)->getJson('/api/communities?search=night')->assertJsonPath('data.total', 0);
        $this->getJson("/api/communities/{$c->slug}")->assertStatus(404);
        $this->postJson("/api/communities/{$c->id}/join")->assertStatus(403);
        $this->postJson('/api/communities/join-by-code', ['code' => strtolower($c->join_code)])->assertOk()->assertJsonPath('data.status', 'active');
        $this->getJson("/api/communities/{$c->slug}")->assertOk();
    }

    public function test_direct_chat_needs_acceptance_and_stays_private(): void
    {
        $chat = $this->actingAs($this->asha)->postJson('/api/conversations', ['user_id' => $this->ravi->id])->assertOk()->json('data.id');
        $url = "/api/conversations/{$chat}/messages";
        $first = $this->postJson($url, ['body' => 'Hello'])->assertStatus(201)->json('data.id');
        $this->postJson($url, ['body' => 'Hello again'])->assertStatus(403);
        $this->postJson("/api/conversations/{$chat}/respond", ['accept' => true])->assertStatus(403);

        $this->actingAs($this->outsider)->getJson($url)->assertStatus(404);
        $this->postJson($url, ['body' => 'x'])->assertStatus(404);
        $this->postJson("/api/messages/{$first}/react", ['emoji' => '👍'])->assertStatus(404);
        $this->postJson('/api/reports', ['type' => 'message', 'id' => $first, 'reason' => 'spam'])->assertStatus(404);

        $this->actingAs($this->ravi)->postJson($url, ['body' => 'early'])->assertStatus(403);
        $this->getJson('/api/conversations')->assertJsonPath('data.0.unread', 1);
        $this->postJson("/api/conversations/{$chat}/respond", ['accept' => true])->assertOk();
        $sync = $this->getJson($url)->assertJsonPath('data.messages.0.body', 'Hello')->json('data.server_time');
        $this->getJson('/api/conversations')->assertJsonPath('data.0.unread', 0);
        $reply = $this->post($url, ['body' => 'Hi', 'reply_to_id' => $first, 'attachment' => UploadedFile::fake()->image('sum.png', 20, 20)], ['Accept' => 'application/json'])->assertStatus(201)->json('data');
        $this->assertSame('Hello', $reply['reply_to']['body']);

        $this->postJson("/api/messages/{$first}/react", ['emoji' => '👍'])->assertJsonPath('data.reactions.0.count', 1);
        $this->putJson("/api/messages/{$first}", ['body' => 'hacked'])->assertStatus(403);
        $this->get("/api/messages/{$reply['id']}/attachment")->assertOk();

        $this->actingAs($this->asha)->getJson($url.'?since='.urlencode($sync))->assertJsonCount(2, 'data.messages')->assertJsonPath('data.peer_read_id', $reply['id']);
        $this->putJson("/api/messages/{$first}", ['body' => 'Hello!'])->assertOk();
        $this->deleteJson("/api/messages/{$first}")->assertJsonPath('data.removed', true)->assertJsonPath('data.body', null);
        $this->actingAs($this->outsider)->get("/api/messages/{$reply['id']}/attachment", ['Accept' => 'application/json'])->assertStatus(404);

        $this->actingAs($this->ravi)->postJson("/api/study/blocks/{$this->asha->id}")->assertJsonPath('data.blocked', true);
        $this->actingAs($this->asha)->postJson($url, ['body' => 'still there?'])->assertStatus(403);
    }

    public function test_privacy_switch_stops_new_chats(): void
    {
        $this->actingAs($this->ravi)->putJson('/api/study/profile', ['allow_messages' => false, 'language' => 'pa'])->assertOk()->assertJsonPath('data.language', 'pa');
        $this->actingAs($this->asha)->postJson('/api/conversations', ['user_id' => $this->ravi->id])->assertStatus(403);
    }

    public function test_doubt_flow_votes_accept_and_reputation(): void
    {
        $id = $this->actingAs($this->asha)->postJson('/api/doubts', ['title' => 'How to find the last digit of 7^95?', 'body' => 'I get stuck with $7^{95}$', 'tags' => ['number system']])->assertStatus(201)->json('data.id');
        $this->getJson('/api/doubts/similar?title='.urlencode('find last digit of a power'))->assertJsonPath('data.0.id', $id);

        $this->actingAs($this->ravi)->postJson("/api/doubts/{$id}/answers", ['body' => 'The cycle is 7, 9, 3, 1, so the answer is 3.'])->assertStatus(201);
        $answer = DoubtAnswer::first();
        $this->postJson('/api/doubts/vote', ['type' => 'answer', 'id' => $answer->id])->assertStatus(422);
        $this->postJson("/api/answers/{$answer->id}/accept")->assertStatus(403);
        $this->postJson("/api/answers/{$answer->id}/verify")->assertStatus(403);

        $this->actingAs($this->asha)->getJson('/api/notifications')->assertJsonPath('data.unread', 1);
        $this->postJson('/api/doubts/vote', ['type' => 'answer', 'id' => $answer->id])->assertJsonPath('data.count', 1);
        $this->postJson("/api/answers/{$answer->id}/accept")->assertOk();
        $this->assertSame(17, (int) \App\Models\XpEvent::where('user_id', $this->ravi->id)->sum('points'));
        $this->postJson('/api/doubts/vote', ['type' => 'answer', 'id' => $answer->id])->assertJsonPath('data.voted', false);
        $this->postJson("/api/answers/{$answer->id}/accept")->assertJsonPath('data.accepted', false);
        $this->assertSame(0, (int) \App\Models\XpEvent::where('user_id', $this->ravi->id)->sum('points'));

        $this->ravi->staffRoles()->attach(Role::where('name', 'teacher')->value('id'));
        $this->actingAs($this->ravi->fresh())->postJson("/api/answers/{$answer->id}/verify")->assertJsonPath('data.verified', true);
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/doubts/{$id}")->assertOk()->assertJsonPath('data.answers.0.verified_by', $this->ravi->name)->assertJsonMissingPath('data.user.email');
        foreach (['trending', 'unanswered', 'solved', 'latest'] as $filter) {
            $this->getJson("/api/doubts?filter={$filter}")->assertOk();
        }
    }

    public function test_moderator_handles_reports(): void
    {
        $id = $this->actingAs($this->asha)->postJson('/api/doubts', ['title' => 'Buy cheap answers here now', 'body' => 'spam'])->json('data.id');
        $this->actingAs($this->ravi)->postJson('/api/reports', ['type' => 'doubt', 'id' => $id, 'reason' => 'spam'])->assertStatus(201);
        $this->getJson('/api/admin/reports')->assertStatus(403);
        $this->outsider->staffRoles()->attach(Role::where('name', 'moderator')->value('id'));
        $this->actingAs($this->outsider->fresh());
        $report = $this->getJson('/api/admin/reports')->assertJsonPath('data.data.0.author.id', $this->asha->id)->json('data.data.0.id');
        $this->postJson("/api/admin/reports/{$report}", ['action' => 'remove'])->assertOk();
        $this->getJson("/api/doubts/{$id}")->assertStatus(404);
        $this->getJson('/api/admin/questions')->assertStatus(403);
        $this->getJson('/api/admin/dashboard')->assertStatus(403);
    }

    public function test_planner_devices_and_account_deletion(): void
    {
        $token = $this->asha->createToken('phone')->plainTextToken;
        $h = ['Authorization' => "Bearer {$token}"];
        $task = $this->postJson('/api/study/tasks', ['title' => 'Revise ratios'], $h)->assertStatus(201)->json('data.id');
        $this->patchJson("/api/study/tasks/{$task}", [], $h)->assertOk();
        $this->getJson('/api/study/devices', $h)->assertJsonPath('data.0.current', true);
        $this->postJson('/api/study/delete-account', ['confirm' => 'no'], $h)->assertStatus(422);
        $this->postJson('/api/study/delete-account', ['confirm' => 'DELETE'], $h)->assertOk();
        $this->assertDatabaseMissing('users', ['email' => $this->asha->email]);
        $this->assertDatabaseHas('users', ['id' => $this->asha->id, 'name' => 'Deleted user']);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/study/tasks', $h)->assertStatus(401);
        $this->actingAs($this->ravi)->deleteJson("/api/study/tasks/{$task}")->assertStatus(404);
    }

    public function test_message_removed_by_community_owner_not_by_members(): void
    {
        $c = $this->community('public');
        $this->actingAs($this->ravi)->postJson("/api/communities/{$c->id}/join")->assertOk();
        $this->actingAs($this->outsider)->postJson("/api/communities/{$c->id}/join")->assertOk();
        $m = $this->postJson("/api/conversations/{$c->conversation->id}/messages", ['body' => 'hey'])->assertStatus(201)->json('data.id');
        $this->actingAs($this->ravi)->deleteJson("/api/messages/{$m}")->assertStatus(403);
        $this->actingAs($this->asha)->deleteJson("/api/messages/{$m}")->assertOk();
        $this->assertNotNull(Message::find($m)->removed_at);
        $this->getJson('/api/conversations')->assertJsonPath('data.0.title', 'Night Owls');
        $this->getJson('/api/conversations/people?search='.urlencode(mb_substr($this->ravi->name, 0, 4)))->assertOk();
    }
}
