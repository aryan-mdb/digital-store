<?php

namespace App\Services\Product;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** The single answer to "may this user open this product?". */
class ProductAccess
{
    public function has(User $user, Product $product): bool
    {
        $ids = DB::table('bundle_items')->where('product_id', $product->id)->pluck('bundle_id')->push($product->id);

        return $this->activeItems($user)->whereIn('product_id', $ids)->exists();
    }

    /** Buyers, admins and the product's own author. */
    public function canOpen(User $user, Product $product): bool
    {
        return $user->isAdmin() || $product->created_by === $user->id || $this->has($user, $product);
    }

    /**
     * Everything the user can open right now, bundles expanded.
     *
     * @return Collection<int, array{product: Product, expires_at: mixed, order_number: string, purchased_at: mixed}>
     */
    public function library(User $user): Collection
    {
        $rows = collect();
        $items = $this->activeItems($user)->with(['order', 'product' => fn ($q) => $q->withTrashed(), 'product.category', 'product.bundleProducts.category'])->latest('id')->get();

        foreach ($items as $item) {
            if (! $item->product) {
                continue;
            }
            foreach (collect([$item->product])->concat($item->product->bundleProducts) as $product) {
                $current = $rows->get($product->id);
                // Bought more than once: keep whichever access lasts longest.
                if ($current && (! $current['expires_at'] || ($item->access_expires_at && $item->access_expires_at <= $current['expires_at']))) {
                    continue;
                }
                $rows->put($product->id, [
                    'product' => $product,
                    'expires_at' => $item->access_expires_at,
                    'order_number' => $item->order->order_number,
                    'purchased_at' => $item->order->paid_at ?? $item->order->created_at,
                ]);
            }
        }

        return $rows->values();
    }

    private function activeItems(User $user): Builder
    {
        return OrderItem::query()
            ->whereHas('order', fn ($q) => $q->where('user_id', $user->id)
                ->where('payment_status', Order::PAYMENT_PAID)->whereNull('refunded_at'))
            ->where(fn ($q) => $q->whereNull('access_expires_at')->orWhere('access_expires_at', '>', now()));
    }
}
