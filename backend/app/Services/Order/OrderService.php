<?php

namespace App\Services\Order;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Payment\RazorpayService;
use App\Services\Wallet\WalletService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private readonly WalletService $wallet,
        private readonly CouponService $coupons,
        private readonly RazorpayService $razorpay,
    ) {
    }

    /** Single-product shortcut for createForProducts(). */
    public function createForProduct(
        User $user,
        Product $product,
        bool $useWallet = false,
        string $paymentMethod = Order::METHOD_CRYPTO,
        array $shipping = [],
    ): Order {
        return $this->createForProducts($user, collect([$product]), $useWallet, $paymentMethod, $shipping);
    }

    /**
     * Create a pending order with one item per product, in a transaction so
     * the order, coupon use and wallet debit always land together.
     *
     * A coupon is applied first, then (if $useWallet) as much wallet balance
     * as possible. When nothing is left to pay, the order completes at once.
     *
     * $paymentMethod is one of Order::METHOD_CRYPTO / METHOD_RAZORPAY /
     * METHOD_COD; $shipping is the delivery address (required by the
     * controller for shipped products).
     *
     * @param  \Illuminate\Support\Collection<int, Product>  $products
     */
    public function createForProducts(
        User $user,
        Collection $products,
        bool $useWallet = false,
        string $paymentMethod = Order::METHOD_CRYPTO,
        array $shipping = [],
        ?string $couponCode = null,
    ): Order {
        foreach ($products as $product) {
            if ($product->status !== Product::STATUS_ACTIVE) {
                throw ValidationException::withMessages(['product' => "“{$product->name}” is not currently available."]);
            }

            // Digital products can only be bought once; physical ones can be re-ordered.
            if (! $product->isPhysical() && $product->isPurchasedBy($user)) {
                throw ValidationException::withMessages(['product' => 'You already own this product.']);
            }
        }

        $currencies = $products->map(fn ($p) => Product::normalizeCurrency($p->currency))->unique();
        if ($currencies->count() !== 1) {
            throw ValidationException::withMessages(['product' => 'Items priced in different currencies must be bought separately.']);
        }

        return DB::transaction(function () use ($user, $products, $currencies, $useWallet, $paymentMethod, $shipping, $couponCode) {
            $subtotal = round($products->sum(fn ($p) => (float) $p->price), 2);
            $quote = $couponCode && $subtotal > 0 ? $this->coupons->quote($user, $couponCode, $subtotal, lock: true) : null;
            $discount = $quote['discount'] ?? 0.0;
            $due = round($subtotal - $discount, 2);
            $walletAmountUsed = 0.0;

            if ($useWallet && $due > 0) {
                $walletAmountUsed = min((float) $this->wallet->walletFor($user)->balance, $due);
            }

            $remaining = round($due - $walletAmountUsed, 2);
            $nothingToPay = $remaining <= 0;

            if (! $nothingToPay && $remaining < 1 && $paymentMethod === Order::METHOD_RAZORPAY) {
                throw ValidationException::withMessages(['payment_method' => 'Online payments start at 1.00. Change the coupon or wallet amount and try again.']);
            }

            $order = Order::create([
                'user_id' => $user->id,
                'order_number' => Order::generateOrderNumber(),
                'total_amount' => $remaining,
                'wallet_amount_used' => $walletAmountUsed,
                'coupon_id' => $quote ? $quote['coupon']->id : null,
                'discount_amount' => $discount,
                'currency' => $currencies->first(),
                'status' => Order::STATUS_PENDING,
                'payment_status' => Order::PAYMENT_PENDING,
                'payment_method' => ! $nothingToPay ? $paymentMethod : ($walletAmountUsed > 0 ? Order::METHOD_WALLET : Order::METHOD_FREE),
                ...$this->shippingColumns($shipping),
            ]);

            foreach ($products as $product) {
                $order->items()->create(['product_id' => $product->id, 'price' => $product->price, 'quantity' => 1]);
            }

            if ($walletAmountUsed > 0) {
                $this->wallet->debit(
                    $user,
                    $walletAmountUsed,
                    WalletTransaction::SOURCE_ORDER_REDEMPTION,
                    $order->id,
                    "Applied to order {$order->order_number}"
                );
            }

            if ($nothingToPay) {
                // OrderObserver grants access and starts delivery tracking on this change.
                $order->update(['payment_status' => Order::PAYMENT_PAID, 'status' => Order::STATUS_COMPLETED]);
            } elseif ($order->hasShipping() && $paymentMethod === Order::METHOD_COD) {
                $order->addTrackingEvent('placed', null, 'Order placed — Cash on Delivery');
            }

            return $order->load('items.product');
        });
    }

    /**
     * Full refund: card/UPI money goes back through Razorpay, wallet money to
     * the wallet, and access to the products ends. COD and crypto payments
     * must be returned by hand, so only the record is made for those.
     */
    public function refund(Order $order, string $reason): Order
    {
        return DB::transaction(function () use ($order, $reason) {
            $order = Order::lockForUpdate()->findOrFail($order->id);

            if (! $order->isPaid()) {
                throw ValidationException::withMessages(['order' => 'Only a paid order that has not been refunded can be refunded.']);
            }

            $refundId = $order->payment_method === Order::METHOD_RAZORPAY && $order->razorpay_payment_id
                ? $this->razorpay->refund($order)
                : null;

            if ((float) $order->wallet_amount_used > 0) {
                $this->wallet->credit($order->user, (float) $order->wallet_amount_used, WalletTransaction::SOURCE_ADMIN_ADJUSTMENT, $order->id, "Refund for order {$order->order_number}");
            }

            $order->update([
                'status' => Order::STATUS_CANCELLED,
                'refunded_at' => now(),
                'refund_amount' => (float) $order->total_amount + (float) $order->wallet_amount_used,
                'refund_id' => $refundId,
                'refund_reason' => $reason,
            ]);

            return $order;
        });
    }

    /**
     * Marks a Razorpay payment as successful. Idempotent — the browser
     * callback and the webhook may both arrive. Delivery tracking is
     * started by OrderObserver once payment_status flips to paid.
     */
    public function markPaidViaRazorpay(Order $order, string $razorpayPaymentId): Order
    {
        return DB::transaction(function () use ($order, $razorpayPaymentId) {
            $locked = Order::lockForUpdate()->findOrFail($order->id);

            if ($locked->payment_status !== Order::PAYMENT_PAID) {
                $locked->update([
                    'payment_status' => Order::PAYMENT_PAID,
                    'status' => Order::STATUS_COMPLETED,
                    'razorpay_payment_id' => $razorpayPaymentId,
                ]);
            }

            return $locked;
        });
    }

    private function shippingColumns(array $shipping): array
    {
        if (empty($shipping['address'])) {
            return [];
        }

        return [
            'shipping_name' => $shipping['name'] ?? null,
            'shipping_phone' => $shipping['phone'] ?? null,
            'shipping_address' => $shipping['address'],
            'shipping_city' => $shipping['city'] ?? null,
            'shipping_state' => $shipping['state'] ?? null,
            'shipping_pincode' => $shipping['pincode'] ?? null,
        ];
    }
}
