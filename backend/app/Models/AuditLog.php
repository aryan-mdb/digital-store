<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['meta' => 'array'];
    }

    public function user() { return $this->belongsTo(User::class); }

    public static function record(string $action, ?string $subject = null, array $meta = []): void
    {
        static::create([
            'user_id' => request()->user()?->id, 'action' => $action, 'subject' => $subject,
            'meta' => $meta, 'ip' => request()->ip(),
        ]);
    }
}
