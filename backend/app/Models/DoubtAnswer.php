<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class DoubtAnswer extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function doubt() { return $this->belongsTo(Doubt::class); }
    public function verifier() { return $this->belongsTo(User::class, 'verified_by'); }
    public function votes() { return $this->morphMany(Vote::class, 'votable'); }
    public function comments() { return $this->morphMany(Comment::class, 'commentable'); }
}
