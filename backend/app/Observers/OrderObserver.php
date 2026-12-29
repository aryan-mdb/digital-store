<?php

namespace App\Observers;

use App\Models\CartItem;
use App\Models\Order;
use App\Services\Study\Notifier;
use App\Services\Referral\ReferralService;

class OrderObserver
{
    public function __construct(
        private readonly ReferralService $referrals,
        private readonly Notifier $notifier,
    ) {
    }

    /**
     * Handles an order created already paid (e.g. fully covered by wallet
     * balance at checkout, so there's no separate "payment" step).
     */
    public function created(Order $order): void
    {
        if ($order->payment_status === Order::PAYMENT_PAID) {
            $this->referrals->rewardForOrder($order);
        }
    }

    /**
     * Handles an order transitioning to paid later (e.g. crypto payment
     * confirmed via webhook or status poll).
     */
    public function updated(Order $order): void
    {
        if ($order->wasChanged('payment_status') && $order->payment_status === Order::PAYMENT_PAID) {
            $this->referrals->rewardForOrder($order);
            $this->grantAccess($order);

            // Prepaid (Razorpay / crypto) shipped orders enter the delivery
            // pipeline once paid. COD orders already have a "placed" event.
            if ($order->hasShipping() && ! $order->tracking_status) {
                $order->addTrackingEvent('placed', null, 'Order placed — payment received');
            }
        }
    }

    /** Starts each item's access period, empties it from the cart and tells the buyer. */
    private function grantAccess(Order $order): void
    {
        $order->forceFill(['paid_at' => now()])->saveQuietly();
        $items = $order->items()->with('product')->get();

        foreach ($items as $item) {
            if ($item->product?->access_days) {
                $item->update(['access_expires_at' => now()->addDays($item->product->access_days)]);
            }
        }

        CartItem::where('user_id', $order->user_id)->whereIn('product_id', $items->pluck('product_id'))->delete();

        if ($order->user) {
            $this->notifier->send($order->user, 'payment', 'Payment confirmed', "Order {$order->order_number} is complete.", "/dashboard/orders/{$order->id}", "paid:{$order->id}");
        }
    }
}
