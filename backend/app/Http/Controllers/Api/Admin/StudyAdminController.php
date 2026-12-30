<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\Role;
use App\Services\Order\OrderService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Admin-only: coupons, refunds, revenue, roles, contact inbox, audit log and account-sharing signals. */
class StudyAdminController extends Controller
{
    use ApiResponse;

    public function coupons()
    {
        return $this->success(Coupon::withCount(['orders' => fn ($q) => $q->where('payment_status', 'paid')])->latest('id')->get());
    }

    public function saveCoupon(Request $request, ?Coupon $coupon = null)
    {
        $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        $data = $request->validate([
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('coupons', 'code')->ignore($coupon?->id)],
            'type' => 'required|in:percent,fixed', 'value' => ['required', 'numeric', 'gt:0', $request->input('type') === 'percent' ? 'max:100' : 'max:100000'],
            'min_amount' => 'nullable|numeric|min:0', 'max_discount' => 'nullable|numeric|min:1', 'max_uses' => 'nullable|integer|min:1', 'per_user_limit' => 'required|integer|min:1|max:1000',
            'starts_at' => 'nullable|date', 'expires_at' => 'nullable|date', 'is_active' => 'required|boolean', 'show_on_site' => 'sometimes|boolean',
        ]);
        $data['min_amount'] ??= 0;
        $coupon = $coupon?->exists ? tap($coupon)->update($data) : Coupon::create($data);
        AuditLog::record('coupon.saved', $coupon->code, $data);

        return $this->success($coupon, 'Coupon saved');
    }

    public function deleteCoupon(Coupon $coupon)
    {
        AuditLog::record('coupon.deleted', $coupon->code);
        $coupon->delete();

        return $this->success(null, 'Coupon deleted');
    }

    public function refund(Request $request, Order $order, OrderService $orders)
    {
        $reason = $request->validate(['reason' => 'required|string|max:500'])['reason'];
        try {
            $order = $orders->refund($order, $reason);
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage(), null, 502);
        }
        AuditLog::record('order.refunded', $order->order_number, ['amount' => $order->refund_amount, 'reason' => $reason]);

        return $this->success(new OrderResource($order->load('user', 'items.product', 'trackingEvents')), 'Order refunded');
    }

    /** Paid orders per day in a date range; ?export=csv downloads the orders themselves. */
    public function revenue(Request $request)
    {
        $data = $request->validate(['from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d|after_or_equal:from', 'export' => 'nullable|in:csv']);
        $from = now()->parse($data['from'] ?? now()->subDays(29)->toDateString())->startOfDay();
        $to = now()->parse($data['to'] ?? now()->toDateString())->endOfDay();
        $query = Order::where('payment_status', 'paid')->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$from, $to]);

        if (($data['export'] ?? null) === 'csv') {
            return response()->streamDownload(function () use ($query) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Order', 'Date', 'Customer', 'Items', 'Method', 'Discount', 'Wallet', 'Paid', 'Currency', 'Refunded'], ',', '"', '');
                $query->with('user', 'items.product')->orderBy('id')->chunk(200, function ($orders) use ($out) {
                    foreach ($orders as $o) {
                        // A leading = + - @ would run as a formula in Excel.
                        $safe = fn ($v) => preg_match('/^[=+\-@\t\r]/', (string) $v) ? "'".$v : $v;
                        fputcsv($out, [$o->order_number, $o->paid_at ?? $o->created_at, $safe($o->user?->name), $safe($o->items->map(fn ($i) => $i->product?->name)->implode('; ')), $o->payment_method, $o->discount_amount, $o->wallet_amount_used, $o->total_amount, $o->currency, $o->refund_amount], ',', '"', '');
                    }
                });
                fclose($out);
            }, "revenue-{$from->toDateString()}-to-{$to->toDateString()}.csv", ['Content-Type' => 'text/csv']);
        }

        $orders = $query->get(['id', 'total_amount', 'refund_amount', 'discount_amount', 'paid_at', 'created_at', 'refunded_at']);
        $gross = (float) $orders->sum('total_amount');
        $refunds = (float) $orders->sum(fn ($o) => $o->refunded_at ? (float) $o->total_amount : 0);
        $days = $orders->groupBy(fn ($o) => ($o->paid_at ?? $o->created_at)->toDateString());

        return $this->success([
            'from' => $from->toDateString(), 'to' => $to->toDateString(), 'orders' => $orders->count(), 'gross' => round($gross, 2), 'refunds' => round($refunds, 2),
            'net' => round($gross - $refunds, 2), 'discounts' => round((float) $orders->sum('discount_amount'), 2),
            'days' => collect($from->toPeriod($to))->take(366)->map(fn ($d) => ['day' => $d->toDateString(), 'amount' => round((float) ($days->get($d->toDateString())?->sum('total_amount') ?? 0), 2)])->values(),
        ]);
    }

    public function roles()
    {
        return $this->success(Role::withCount('users')->get());
    }

    public function messages()
    {
        return $this->success(ContactMessage::orderByRaw('CASE WHEN handled_at IS NULL THEN 0 ELSE 1 END')->latest('id')->paginate(20));
    }

    public function handleMessage(ContactMessage $message)
    {
        $message->update(['handled_at' => $message->handled_at ? null : now()]);

        return $this->success($message);
    }

    public function audit(Request $request)
    {
        return $this->success(AuditLog::with('user:id,name')->when($request->filled('action'), fn ($q) => $q->whereLike('action', '%'.$request->string('action').'%'))->latest('id')->paginate(30));
    }

    /** Accounts that opened paid files from many networks in a week — a hint of sharing, not proof. */
    public function sharing()
    {
        return $this->success(DB::table('content_access_logs')->join('users', 'users.id', '=', 'content_access_logs.user_id')
            ->where('content_access_logs.created_at', '>', now()->subDays(7))->groupBy('users.id', 'users.name', 'users.email')
            ->selectRaw('users.id, users.name, users.email, COUNT(DISTINCT content_access_logs.ip) as networks, COUNT(*) as opens')
            ->havingRaw('COUNT(DISTINCT content_access_logs.ip) >= 6')->orderByDesc('networks')->limit(50)->get());
    }
}
