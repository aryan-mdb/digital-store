<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Conversation extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    public function community() { return $this->belongsTo(Community::class); }
    public function messages() { return $this->hasMany(Message::class); }
    public function participants() { return $this->hasMany(ConversationUser::class); }
    public function lastMessage() { return $this->hasOne(Message::class)->latestOfMany(); }
}
