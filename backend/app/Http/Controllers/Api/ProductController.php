<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Product\StoreProductRequest;
use App\Http\Requests\Product\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\AuditLog;
use App\Models\Product;
use App\Services\Product\ProductFileService;
use App\Support\Permissions;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProductFileService $files)
    {
    }

    /**
     * Public/browse listing — search, filter by category, price range.
     */
    public function index(Request $request)
    {
        $query = Product::query()->with('category')
            ->withCount(['orderItems' => fn ($q) => $q->whereHas('order', fn ($q) => $q->where('payment_status', 'paid')), 'reviews', 'exams'])
            ->withAvg('reviews', 'rating');
        $user = $request->user();

        // ?manage=1 is the staff catalogue: drafts included, teachers limited to their own.
        $managing = $request->boolean('manage') && $user?->hasPermission(Permissions::PRODUCTS);
        if ($managing && ! $user->hasPermission(Permissions::PRODUCTS_ANY)) {
            $query->where('created_by', $user->id);
        }

        if (! $managing && ! $user?->isAdmin()) {
            $query->where('status', Product::STATUS_ACTIVE);
        } elseif ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }

        if ($request->filled('search')) {
            $term = $request->string('search');
            $query->where(function ($q) use ($term) {
                foreach (['name', 'short_description', 'subject', 'topic'] as $column) {
                    $q->orWhereLike($column, "%{$term}%");
                }
            });
        }

        foreach (['type', 'subject', 'language'] as $filter) {
            if ($request->filled($filter)) {
                // Notes written in all three languages belong under each of them.
                $filter === 'language' ? $query->whereIn($filter, [(string) $request->string($filter), 'multi']) : $query->where($filter, $request->string($filter));
            }
        }
        if ($request->boolean('free')) {
            $query->where('price', '<=', 0);
        }
        if ($request->boolean('featured')) {
            $query->where('featured', true);
        }

        if ($request->filled('min_price')) {
            $query->where('price', '>=', $request->float('min_price'));
        }

        if ($request->filled('max_price')) {
            $query->where('price', '<=', $request->float('max_price'));
        }

        $sort = $request->string('sort', 'newest');
        match ((string) $sort) {
            'price_asc' => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'name' => $query->orderBy('name', 'asc'),
            'discount' => $query->orderByRaw('CASE WHEN original_price > price AND price > 0 THEN (original_price - price) * 1.0 / original_price ELSE 0 END desc')->orderByDesc('id'),
            'popular' => $query->orderByDesc('order_items_count'),
            'rating' => $query->orderByRaw('COALESCE((select avg(rating) from product_reviews where product_reviews.product_id = products.id), 0) desc'),
            default => $query->orderBy('created_at', 'desc'),
        };

        $products = $query->paginate(min(100, max(1, $request->integer('per_page', 12))));

        return $this->success($products->through(fn ($p) => new ProductResource($p)), 'OK');
    }

    public function show(Request $request, Product $product)
    {
        abort_unless($product->status === Product::STATUS_ACTIVE || $request->user()?->hasPermission(Permissions::PRODUCTS), 404);

        $product->load('category', 'creator', 'bundleProducts')->loadCount('reviews', 'exams')->loadAvg('reviews', 'rating');
        $related = Product::where('status', Product::STATUS_ACTIVE)->where('category_id', $product->category_id)->whereKeyNot($product->id)
            ->with('category')->withCount('reviews')->withAvg('reviews', 'rating')->latest()->limit(4)->get();

        return $this->success([
            ...(new ProductResource($product))->resolve($request),
            'related' => ProductResource::collection($related),
            'exams' => $product->exams()->where('is_published', true)->withCount('questions')->get(['id', 'title', 'slug', 'duration_minutes']),
            'in_wishlist' => $request->user() ? \App\Models\WishlistItem::where(['user_id' => $request->user()->id, 'product_id' => $product->id])->exists() : false,
        ], 'OK');
    }

    public function store(StoreProductRequest $request)
    {
        $data = $request->safe()->except(['thumbnail', 'product_file', 'bundle_product_ids']);
        $data['created_by'] = $request->user()->id;
        $data['currency'] = $data['currency'] ?? 'INR';

        if ($request->hasFile('thumbnail')) {
            $data = array_merge($data, $this->files->thumbnailDataFromUpload($request->file('thumbnail')));
        }

        if ($request->hasFile('product_file')) {
            $data['product_file'] = $this->files->storeProductFile($request->file('product_file'));
        }

        $product = Product::create($data);
        $product->bundleProducts()->sync($request->validated('bundle_product_ids') ?? []);

        return $this->success(new ProductResource($product->load('category')), 'Product created successfully', 201);
    }

    public function update(UpdateProductRequest $request, Product $product)
    {
        $this->authorizeOwner($request, $product);
        $data = $request->safe()->except(['thumbnail', 'product_file', 'remove_product_file', 'bundle_product_ids']);

        if ($request->hasFile('thumbnail')) {
            $data = array_merge($data, $this->files->thumbnailDataFromUpload($request->file('thumbnail')));
        }

        if ($request->hasFile('product_file')) {
            $data['product_file'] = $this->files->replaceProductFile($product, $request->file('product_file'));
            $data['file_version'] = $product->file_version + 1;
        } elseif ($request->boolean('remove_product_file')) {
            // Admin switched a download product to a shipped one.
            $this->files->deleteAll($product);
            $data['product_file'] = null;
        }

        $product->update($data);
        if ($request->has('bundle_product_ids')) {
            $product->bundleProducts()->sync(array_diff($request->validated('bundle_product_ids') ?? [], [$product->id]));
        }

        return $this->success(new ProductResource($product->load('category')), 'Product updated successfully');
    }

    public function destroy(Request $request, Product $product)
    {
        $this->authorizeOwner($request, $product);

        // Students who paid must keep what they bought.
        if ($product->orderItems()->whereHas('order', fn ($q) => $q->where('payment_status', 'paid'))->exists()) {
            return $this->error('Students have bought this product, so it cannot be deleted. Set it to inactive to stop selling it.', null, 409);
        }
        AuditLog::record('product.deleted', "Product #{$product->id} {$product->name}");
        $this->files->deleteAll($product);
        $product->delete();

        return $this->success(null, 'Product deleted successfully');
    }

    public function toggleStatus(Request $request, Product $product)
    {
        $this->authorizeOwner($request, $product);
        $product->update([
            'status' => $product->status === Product::STATUS_ACTIVE
                ? Product::STATUS_INACTIVE
                : Product::STATUS_ACTIVE,
        ]);

        return $this->success(new ProductResource($product), 'Product status updated');
    }

    private function authorizeOwner(Request $request, Product $product): void
    {
        if ($product->created_by !== $request->user()->id && ! $request->user()->hasPermission(Permissions::PRODUCTS_ANY)) {
            throw new AuthorizationException('You can only manage products you created.');
        }
    }
}
