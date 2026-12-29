<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttemptAnswer extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['answer' => 'array', 'marked' => 'boolean', 'is_correct' => 'boolean', 'marks' => 'float'];
    }

    public function question() { return $this->belongsTo(Question::class)->withTrashed(); }
}
