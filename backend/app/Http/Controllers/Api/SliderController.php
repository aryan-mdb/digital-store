<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Slider;
use App\Services\Study\Progress;
use App\Support\ImageOptimizer;
use Illuminate\Http\Request;

/** Job banners that slide at the top of the home page. */
class SliderController extends Controller
{
    use ApiResponse;

    public function index()
    {
        // The nearest last date first; jobs without one after that.
        return $this->success($this->all(Slider::showing()->orderBy('sort_order')->orderByRaw('CASE WHEN last_date IS NULL THEN 1 ELSE 0 END')->orderBy('last_date')->orderByDesc('id')->limit(10)));
    }

    public function adminIndex()
    {
        return $this->success($this->all(Slider::whereNotNull('texts')->latest('id')->limit(100)));
    }

    public function store(Request $request)
    {
        return $this->success($this->present(Slider::create($this->validated($request))), 'The banner is saved', 201);
    }

    public function update(Request $request, Slider $slider)
    {
        $slider->update($this->validated($request, $slider));

        return $this->success($this->present($slider), 'The banner is saved');
    }

    public function toggleStatus(Slider $slider)
    {
        $slider->update(['is_active' => ! $slider->is_active]);

        return $this->success($this->present($slider));
    }

    public function destroy(Slider $slider)
    {
        $slider->delete();

        return $this->success(null, 'The banner is deleted');
    }

    private function validated(Request $request, ?Slider $slider = null): array
    {
        $today = Progress::today()->toDateString();
        $data = $request->validate([
            'texts' => 'required|array:title,note', 'texts.title' => 'required|array:en,hi,pa', 'texts.note' => 'nullable|array:en,hi,pa',
            'texts.title.en' => 'required|string|max:120', 'texts.title.hi' => 'nullable|string|max:120', 'texts.title.pa' => 'nullable|string|max:120', 'texts.note.*' => 'nullable|string|max:240',
            'posts' => 'nullable|integer|min:1|max:9999999', 'is_official' => 'required|boolean', 'is_active' => 'required|boolean',
            'apply_from' => 'nullable|date_format:Y-m-d', 'last_date' => ['nullable', 'date_format:Y-m-d', "after_or_equal:{$today}", ...($request->filled('apply_from') ? ['after_or_equal:apply_from'] : [])],
            'show_until' => ['nullable', 'required_without:last_date', 'date_format:Y-m-d', "after_or_equal:{$today}"],
            'button_link' => ['required', 'url:http,https', 'max:255'], 'prepare_link' => ['nullable', 'string', 'max:255', 'regex:~^/(?!/)[\w\-/?=&#%.]*$~'],
            'image' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:8192', 'remove_image' => 'nullable|boolean',
        ], [
            'show_until.required_without' => 'Give the last date to apply, or the day after which the banner should go away.',
            'last_date.after_or_equal' => 'The last date to apply cannot be in the past or before the first date.',
            'show_until.after_or_equal' => 'This day is already over, so nobody would see the banner.',
            'button_link.*' => 'Give the full address of the official website, starting with https://',
        ]);
        $clean = fn (?array $words) => array_map(fn ($t) => trim((string) $t), array_replace(['en' => '', 'hi' => '', 'pa' => ''], $words ?? []));
        $data['texts'] = ['title' => $clean($data['texts']['title']), 'note' => $clean($data['texts']['note'] ?? null)];
        $data += ['posts' => null, 'apply_from' => null, 'last_date' => null, 'show_until' => null, 'prepare_link' => null];

        if ($request->hasFile('image')) {
            [$data['image_data'], $data['image_mime']] = ImageOptimizer::fromUpload($request->file('image'), 1000);
        } elseif ($request->boolean('remove_image')) {
            $data['image_data'] = $data['image_mime'] = null;
        }
        unset($data['image'], $data['remove_image']);

        return $data;
    }

    private function all($query): array
    {
        // The pictures are served by their own address, so they are not read here.
        return $query->get(['id', 'texts', 'posts', 'is_official', 'is_active', 'apply_from', 'last_date', 'show_until', 'button_link', 'prepare_link', 'image_mime', 'updated_at'])->map(fn ($s) => $this->present($s))->all();
    }

    private function present(Slider $s): array
    {
        $day = fn ($d) => $d ? substr((string) $d, 0, 10) : null;

        return [
            ...$s->only('id', 'texts', 'posts', 'is_official', 'is_active', 'button_link', 'prepare_link'),
            'apply_from' => $day($s->apply_from), 'last_date' => $day($s->last_date), 'show_until' => $day($s->show_until),
            'over' => $day($s->show_until) < Progress::today()->toDateString(),
            // updated_at gives a replaced picture a new address, past the browser's cache.
            'image_url' => $s->image_mime ? url("/media/sliders/{$s->id}/image").'?v='.$s->updated_at?->timestamp : null,
        ];
    }
}
