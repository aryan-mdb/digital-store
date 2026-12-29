<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExamAttempt extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['paper' => 'array', 'started_at' => 'datetime', 'ends_at' => 'datetime', 'submitted_at' => 'datetime', 'score' => 'float', 'max_score' => 'float'];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function exam() { return $this->belongsTo(Exam::class)->withTrashed(); }
    public function answers() { return $this->hasMany(AttemptAnswer::class, 'attempt_id'); }
}
