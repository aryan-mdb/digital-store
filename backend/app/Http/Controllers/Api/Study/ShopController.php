<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\WishlistItem;
use App\Services\Order\CouponService;
use App\Services\Product\ProductFileService;
use App\Support\PublicUser;
use Illuminate\Http\Request;

/** Cart, wishlist, coupon preview, reviews and free PDF previews. */
class ShopController extends Controller
{
    use ApiResponse;

    public function cart(Request $request)
    {
        $products = CartItem::where('user_id', $request->user()->id)->with('product.category')->latest('id')->get()
            ->pluck('product')->filter(fn ($p) => $p && $p->status === Product::STATUS_ACTIVE)->values();

        return $this->success([
            'items' => ProductResource::collection($products),
            'subtotal' => round($products->sum(fn ($p) => (float) $p->price), 2),
        ]);
    }

    public function addToCart(Request $request)
    {
        $product = Product::where('status', Product::STATUS_ACTIVE)->findOrFail($request->validate(['product_id' => 'required|integer'])['product_id']);

        if ($product->isPhysical()) {
            return $this->error('This item is bought on its own because it needs a delivery address.');
        }
        if ($product->isPurchasedBy($request->user())) {
            return $this->error('You already own this product.');
        }
        CartItem::firstOrCreate(['user_id' => $request->user()->id, 'product_id' => $product->id]);

        return $this->cart($request);
    }

    public function removeFromCart(Request $request, int $product)
    {
        CartItem::where(['user_id' => $request->user()->id, 'product_id' => $product])->delete();

        return $this->cart($request);
    }

    public function wishlist(Request $request)
    {
        $products = WishlistItem::where('user_id', $request->user()->id)->with('product.category')->latest('id')->get()->pluck('product')->filter()->values();

        return $this->success(ProductResource::collection($products));
    }

    public function toggleWishlist(Request $request, Product $product)
    {
        $row = ['user_id' => $request->user()->id, 'product_id' => $product->id];
        $removed = WishlistItem::where($row)->delete();
        if (! $removed) {
            WishlistItem::create($row);
        }

        return $this->success(['saved' => ! $removed], $removed ? 'Removed from wishlist' : 'Saved to wishlist');
    }

    public function quoteCoupon(Request $request, CouponService $coupons)
    {
        $data = $request->validate(['code' => 'required|string|max:40', 'product_ids' => 'required|array|min:1|max:50', 'product_ids.*' => 'integer']);
        $subtotal = (float) Product::whereIn('id', $data['product_ids'])->sum('price');
        $quote = $coupons->quote($request->user(), $data['code'], $subtotal);

        return $this->success(['code' => $quote['coupon']->code, 'discount' => $quote['discount'], 'total' => round($subtotal - $quote['discount'], 2)]);
    }

    public function reviews(Product $product)
    {
        $page = $product->reviews()->with('user.profile', 'user.staffRoles')->latest()->paginate(10);

        return $this->success($page->through(fn ($r) => [
            'id' => $r->id, 'rating' => $r->rating, 'body' => $r->body, 'created_at' => $r->created_at, 'user' => PublicUser::of($r->user),
        ]));
    }

    public function review(Request $request, Product $product)
    {
        if (! $product->isPurchasedBy($request->user())) {
            return $this->error('Only students who have this product can review it.', null, 403);
        }
        $data = $request->validate(['rating' => 'required|integer|between:1,5', 'body' => 'nullable|string|max:2000']);
        ProductReview::updateOrCreate(['product_id' => $product->id, 'user_id' => $request->user()->id], $data);

        return $this->success(null, 'Thanks for your review');
    }

    public function preview(Product $product, ProductFileService $files)
    {
        abort_unless($product->status === Product::STATUS_ACTIVE, 404);

        return $files->previewResponse($product) ?? $this->error('No preview is available for this product.', null, 404);
    }
}
