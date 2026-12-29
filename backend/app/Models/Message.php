<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    protected $guarded = ['id'];
    protected $hidden = ['attachment_data'];

    protected function casts(): array
    {
        return ['pinned' => 'boolean', 'edited_at' => 'datetime', 'removed_at' => 'datetime'];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function conversation() { return $this->belongsTo(Conversation::class); }
    public function replyTo() { return $this->belongsTo(Message::class, 'reply_to_id'); }
    public function reactions() { return $this->hasMany(MessageReaction::class); }
}
