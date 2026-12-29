<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function reportable() { return $this->morphTo(); }
}
