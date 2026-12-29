<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserBlock extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function blocked() { return $this->belongsTo(User::class, 'blocked_id'); }

    public static function between(int $a, int $b): bool
    {
        return static::where(['user_id' => $a, 'blocked_id' => $b])->orWhere(fn ($q) => $q->where(['user_id' => $b, 'blocked_id' => $a]))->exists();
    }
}
