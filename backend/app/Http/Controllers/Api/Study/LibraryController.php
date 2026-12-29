<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ReaderNote;
use App\Models\ReadingProgress;
use App\Services\Product\ProductAccess;
use App\Services\Product\ProductFileService;
use App\Services\Study\Progress;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** A student's purchased material: list, protected reading, progress, bookmarks and notes. */
class LibraryController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProductAccess $access, private readonly ProductFileService $files)
    {
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $progress = ReadingProgress::where('user_id', $user->id)->get()->keyBy('product_id');

        return $this->success($this->access->library($user)->map(fn ($row) => [
            ...collect((new ProductResource($row['product']))->toArray($request))->except(['is_purchased', 'description', 'category', 'includes'])->all(),
            'category' => $row['product']->category?->name,
            'expires_at' => $row['expires_at'],
            'order_number' => $row['order_number'],
            'purchased_at' => $row['purchased_at'],
            'page' => $progress->get($row['product']->id)?->page,
            'total_pages' => $progress->get($row['product']->id)?->total_pages,
            'last_read_at' => $progress->get($row['product']->id)?->updated_at,
        ]));
    }

    public function show(Request $request, int $product)
    {
        $product = $this->openable($request, $product);
        $where = ['user_id' => $request->user()->id, 'product_id' => $product->id];

        return $this->success([
            'product' => $product->only('id', 'name', 'slug', 'downloadable', 'file_version', 'type') + ['has_file' => (bool) $product->product_file],
            'page' => ReadingProgress::where($where)->value('page') ?? 1,
            'notes' => ReaderNote::where($where)->orderBy('page')->get(['id', 'kind', 'page', 'body']),
        ]);
    }

    /** ?inline=1 feeds the reader; without it the file downloads, when the product allows that. */
    public function file(Request $request, int $product)
    {
        $product = $this->openable($request, $product);

        if (! $request->boolean('inline') && ! $product->downloadable) {
            return $this->error('This material can only be read online in your library.', null, 403);
        }

        DB::table('content_access_logs')->insert([
            'user_id' => $request->user()->id, 'product_id' => $product->id, 'ip' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 250), 'created_at' => now(),
        ]);

        return $this->files->respond($product, $request->user(), $request->boolean('inline'))
            ?? $this->error('The file is currently unavailable. Please contact support.', null, 404);
    }

    public function saveProgress(Request $request, int $product, Progress $progress)
    {
        $product = $this->openable($request, $product);
        $data = $request->validate(['page' => 'required|integer|min:1|max:10000', 'total_pages' => 'required|integer|min:1|max:10000']);

        ReadingProgress::updateOrCreate(['user_id' => $request->user()->id, 'product_id' => $product->id], $data);
        $progress->studied($request->user());

        return $this->success();
    }

    public function addNote(Request $request, int $product)
    {
        $product = $this->openable($request, $product);
        $data = $request->validate([
            'kind' => 'required|in:bookmark,note',
            'page' => 'required|integer|min:1|max:10000',
            'body' => 'required_if:kind,note|nullable|string|max:3000',
        ]);
        $note = ReaderNote::create([...$data, 'user_id' => $request->user()->id, 'product_id' => $product->id]);

        return $this->success($note->only('id', 'kind', 'page', 'body'), 'Saved', 201);
    }

    public function deleteNote(Request $request, ReaderNote $note)
    {
        abort_unless($note->user_id === $request->user()->id, 404);
        $note->delete();

        return $this->success(null, 'Removed');
    }

    private function openable(Request $request, int $id): Product
    {
        // Buyers keep access even after a product is withdrawn from sale.
        $product = Product::withTrashed()->findOrFail($id);
        if (! $this->access->canOpen($request->user(), $product)) {
            abort(response()->json(['success' => false, 'message' => 'You do not have access to this material.', 'errors' => null], 403));
        }

        return $product;
    }
}
