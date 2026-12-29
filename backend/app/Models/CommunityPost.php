<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class CommunityPost extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['pinned' => 'boolean'];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function community() { return $this->belongsTo(Community::class); }
    public function comments() { return $this->morphMany(Comment::class, 'commentable'); }
}
