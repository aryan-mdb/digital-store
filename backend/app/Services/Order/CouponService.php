<?php

namespace App\Services\Order;

use App\Models\Coupon;
use App\Models\Order;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class CouponService
{
    /**
     * Validates a code for this buyer and subtotal.
     *
     * @return array{coupon: Coupon, discount: float}
     */
    public function quote(User $user, string $code, float $subtotal, bool $lock = false): array
    {
        $query = Coupon::whereRaw('UPPER(code) = ?', [strtoupper(trim($code))]);
        $coupon = ($lock ? $query->lockForUpdate() : $query)->first();

        $problem = match (true) {
            ! $coupon || ! $coupon->is_active => 'This coupon code is not valid.',
            $coupon->starts_at?->isFuture() => 'This coupon is not active yet.',
            $coupon->expires_at?->isPast() => 'This coupon has expired.',
            $subtotal < $coupon->min_amount => 'This coupon needs a minimum order of ₹'.number_format($coupon->min_amount).'.',
            $coupon->max_uses && $this->uses($coupon) >= $coupon->max_uses => 'This coupon has been fully used.',
            $this->uses($coupon, $user) >= $coupon->per_user_limit => 'You have already used this coupon.',
            default => null,
        };

        if ($problem) {
            throw ValidationException::withMessages(['coupon_code' => $problem]);
        }

        $discount = $coupon->type === 'percent' ? $subtotal * $coupon->value / 100 : $coupon->value;
        if ($coupon->max_discount) {
            $discount = min($discount, $coupon->max_discount);
        }

        return ['coupon' => $coupon, 'discount' => round(min($discount, $subtotal), 2)];
    }

    /** Paid orders count; so do checkouts from the last 30 minutes that may still be paid (except the buyer's own). */
    private function uses(Coupon $coupon, ?User $user = null): int
    {
        return $coupon->orders()
            ->when($user, fn ($q) => $q->where('user_id', $user->id))
            ->where(fn ($q) => $q->where('payment_status', Order::PAYMENT_PAID)
                ->when(! $user, fn ($q) => $q->orWhere(fn ($q) => $q->where('payment_status', Order::PAYMENT_PENDING)->where('created_at', '>', now()->subMinutes(30)))))
            ->count();
    }
}
