<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CommunityMember extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function community() { return $this->belongsTo(Community::class); }

    public function isActive(): bool { return $this->status === 'active'; }
    public function canModerate(): bool { return $this->isActive() && in_array($this->role, ['owner', 'moderator'], true); }
}
