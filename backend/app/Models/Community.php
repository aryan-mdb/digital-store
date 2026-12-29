<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Community extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function owner() { return $this->belongsTo(User::class, 'owner_id'); }
    public function category() { return $this->belongsTo(Category::class); }
    public function members() { return $this->hasMany(CommunityMember::class); }
    public function posts() { return $this->hasMany(CommunityPost::class); }
    public function conversation() { return $this->hasOne(Conversation::class); }

    public function membershipOf(?User $user): ?CommunityMember
    {
        return $user ? $this->members()->where('user_id', $user->id)->first() : null;
    }
}
