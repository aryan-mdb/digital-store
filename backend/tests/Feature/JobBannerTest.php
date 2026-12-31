<?php

namespace Tests\Feature;

use App\Models\Slider;
use App\Models\User;
use Database\Seeders\StudyHubSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class JobBannerTest extends TestCase
{
    use RefreshDatabase;

    private function form(array $change = []): array
    {
        return [...['texts' => ['title' => ['en' => 'Clerk', 'hi' => 'क्लर्क', 'pa' => 'ਕਲਰਕ'], 'note' => ['en' => 'Graduates']], 'posts' => 10, 'is_official' => '1', 'is_active' => '1', 'last_date' => '2027-01-18', 'button_link' => 'https://example.gov.in/a.pdf', 'prepare_link' => '/syllabus/punjab-police'], ...$change];
    }

    private function shown(): array
    {
        return array_column($this->getJson('/api/sliders')->assertOk()->json('data'), 'id');
    }

    public function test_a_banner_leaves_by_itself_after_its_last_day_in_india(): void
    {
        Carbon::setTestNow('2027-01-10 06:00:00');
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $a = $this->postJson('/api/admin/sliders', $this->form())->assertCreated()->assertJsonPath('data.show_until', '2027-01-18')->json('data.id');
        $b = $this->postJson('/api/admin/sliders', $this->form(['last_date' => null, 'show_until' => '2027-03-01', 'is_official' => '0']))->assertCreated()->json('data.id');
        $this->assertSame([$a, $b], $this->shown());

        Carbon::setTestNow('2027-01-18 18:00:00'); // 11:30 pm in India
        $this->assertSame([$a, $b], $this->shown());
        Carbon::setTestNow('2027-01-18 18:31:00'); // after midnight in India
        $this->assertSame([$b], $this->shown());
        $this->getJson('/api/admin/sliders')->assertJsonPath('data.1.over', true);

        $this->patchJson("/api/admin/sliders/{$b}/toggle-status")->assertOk();
        $this->assertSame([], $this->shown());
        $this->putJson("/api/admin/sliders/{$a}", $this->form(['last_date' => '2027-01-31']))->assertOk(); // the date was extended
        $this->assertSame([$a], $this->shown());
    }

    public function test_wrong_dates_and_links_are_refused(): void
    {
        Carbon::setTestNow('2027-01-10 06:00:00');
        $this->postJson('/api/admin/sliders', $this->form())->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/api/admin/sliders', $this->form())->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        foreach ([['last_date' => '2027-01-09'], ['last_date' => null], ['apply_from' => '2027-01-20'], ['button_link' => 'javascript:alert(1)'], ['button_link' => ''], ['prepare_link' => '//evil.example'], ['texts' => ['title' => ['en' => '']]]] as $bad) {
            $this->postJson('/api/admin/sliders', $this->form($bad))->assertStatus(422);
        }
        $this->assertSame(0, Slider::count());

        $id = $this->post('/api/admin/sliders', $this->form(['image' => UploadedFile::fake()->image('a.png', 1600, 900)]), ['Accept' => 'application/json'])->assertCreated()->json('data.id');
        $this->assertNotNull($this->getJson('/api/sliders')->json('data.0.image_url'));
        $this->get("/media/sliders/{$id}/image")->assertOk();
        $this->putJson("/api/admin/sliders/{$id}", $this->form(['remove_image' => true]))->assertJsonPath('data.image_url', null);
    }

    public function test_a_chat_app_answer_fills_the_form_without_a_key(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $text = $this->postJson('/api/admin/ai/banner', ['about' => 'PSPCL needs 450 clerks'])->assertOk()->json('data.text');
        $this->assertStringContainsString('PSPCL needs 450 clerks', $text);

        $answer = ['title' => ['en' => 'PSPCL Clerk', 'hi' => 'क्लर्क', 'pa' => 'ਕਲਰਕ'], 'note' => ['en' => 'Graduates'], 'posts' => 450, 'official' => true, 'apply_from' => '2026-12-29', 'last_date' => '2027-02-30', 'website' => 'javascript:x'];
        $this->postJson('/api/admin/ai/banner-answer', ['answer' => "Here it is:\n```json\n".json_encode($answer)."\n```"])->assertOk()
            ->assertJsonPath('data.banner.posts', 450)->assertJsonPath('data.banner.is_official', true)->assertJsonPath('data.banner.apply_from', '2026-12-29')
            ->assertJsonPath('data.banner.last_date', null)->assertJsonPath('data.banner.button_link', '')->assertJsonPath('data.banner.texts.note.pa', '');
        foreach (['no json', '{"title": 5}', '{"title": {"en": ["x"]}}'] as $bad) {
            $this->postJson('/api/admin/ai/banner-answer', ['answer' => $bad])->assertStatus(422);
        }
    }

    public function test_the_first_banners_are_honest_about_what_is_official(): void
    {
        Carbon::setTestNow('2026-12-31 06:00:00');
        User::factory()->create(['role' => 'admin']);
        $this->seed(StudyHubSeeder::class);
        $this->seed(StudyHubSeeder::class);
        $this->assertSame(5500, $this->getJson('/api/sliders')->json('data.0.posts'));
        $all = collect($this->getJson('/api/sliders')->assertOk()->json('data'))->keyBy('posts');
        $this->assertSame([450, 5500, 35600], $all->keys()->sort()->values()->all());
        $this->assertSame([true, false, false], [$all[450]['is_official'], $all[5500]['is_official'], $all[35600]['is_official']]);
    }
}
