<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['value' => 'float', 'min_amount' => 'float', 'max_discount' => 'float', 'starts_at' => 'datetime', 'expires_at' => 'datetime', 'is_active' => 'boolean', 'show_on_site' => 'boolean'];
    }

    public function orders() { return $this->hasMany(Order::class); }
}
