<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Doubt extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];
    protected $hidden = ['image_data'];

    protected function casts(): array
    {
        return ['tags' => 'array'];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function category() { return $this->belongsTo(Category::class); }
    public function answers() { return $this->hasMany(DoubtAnswer::class); }
    public function votes() { return $this->morphMany(Vote::class, 'votable'); }
    public function follows() { return $this->hasMany(DoubtFollow::class); }
}
