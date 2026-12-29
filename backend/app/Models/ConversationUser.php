<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ConversationUser extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['muted' => 'boolean', 'archived' => 'boolean', 'last_read_id' => 'integer'];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function conversation() { return $this->belongsTo(Conversation::class); }
}
