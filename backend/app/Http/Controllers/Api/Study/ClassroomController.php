<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Coupon;
use App\Services\Study\NcertBooks;

/** School classes with their NCERT textbooks, and the offers shown on the website. */
class ClassroomController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly NcertBooks $books)
    {
    }

    public function classes()
    {
        return $this->success($this->books->all()->groupBy('class')->map(fn ($b, $class) => ['class' => $class, 'books' => $b->count(), 'subjects' => $b->pluck('subject')->unique()->values()])->sortKeys()->values());
    }

    public function show(int $class)
    {
        $books = $this->books->all()->where('class', $class)->values();
        abort_if($books->isEmpty(), 404);

        return $this->success(['class' => $class, 'books' => $books, 'category' => Category::where('status', 'active')->where('slug', "class-{$class}")->first(['id', 'name'])]);
    }

    public function book(string $code)
    {
        $book = $this->books->find($code) ?? abort(404);

        return $this->success([...$book, 'official_url' => $this->books->officialUrl($book)]);
    }

    public function chapter(string $code, int $chapter)
    {
        $book = $this->books->find($code);
        abort_unless($book && $chapter >= 1 && $chapter <= $book['chapters'], 404);
        $path = $this->books->chapter($book, $chapter);
        if (! $path) {
            return $this->error('This chapter could not be opened here. Read it on the NCERT website instead.', null, 502);
        }

        return response()->file($path, ['Content-Type' => 'application/pdf', 'Cache-Control' => 'public, max-age=604800']);
    }

    public function offers()
    {
        return $this->success(Coupon::where('is_active', true)->where('show_on_site', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->withCount('orders')->latest('id')->get()->filter(fn ($c) => ! $c->max_uses || $c->orders_count < $c->max_uses)
            ->map->only('code', 'type', 'value', 'max_discount', 'min_amount', 'expires_at')->values());
    }
}
