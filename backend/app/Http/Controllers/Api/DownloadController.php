<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\OrderItem;
use App\Services\Product\ProductFileService;
use Illuminate\Http\Request;

class DownloadController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProductFileService $files)
    {
    }

    /**
     * Secure download of a purchased digital product.
     *
     * Verifies, in order: authentication (route middleware), the order
     * belongs to the requesting user (or they're admin), the order's
     * payment is completed, the product is still attached to the order,
     * and the underlying file still exists on the private disk.
     */
    public function __invoke(Request $request, OrderItem $orderItem)
    {
        $orderItem->load('order', 'product');
        $order = $orderItem->order;
        $product = $orderItem->product;
        $user = $request->user();

        if (! $order || $order->user_id !== $user->id) {
            if (! $user->isAdmin()) {
                return $this->error('This order does not belong to your account.', null, 403);
            }
        }

        if (! $order || ! $order->isPaid()) {
            return $this->error('Payment for this order has not been completed yet.', null, 403);
        }

        if (! $product) {
            return $this->error('The product for this order item no longer exists.', null, 404);
        }

        if ($orderItem->access_expires_at?->isPast()) {
            return $this->error('Your access to this product has expired.', null, 403);
        }

        // ?inline=1 feeds the in-app reader. Locked products are served only
        // this way, uncached, so the dashboard reader is the one way to read them.
        if (! $request->boolean('inline') && ! $product->downloadable) {
            return $this->error('This guide can only be read online in your dashboard.', null, 403);
        }

        return $this->files->respond($product, $user, $request->boolean('inline'))
            ?? $this->error('The product file is currently unavailable. Please contact support.', null, 404);
    }
}
