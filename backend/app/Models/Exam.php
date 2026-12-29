<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Exam extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['quiz_date' => 'date:Y-m-d', 'opens_at' => 'datetime', 'closes_at' => 'datetime', 'marks_correct' => 'float', 'marks_wrong' => 'float', 'shuffle_questions' => 'boolean', 'shuffle_options' => 'boolean', 'is_published' => 'boolean'];
    }

    public function category() { return $this->belongsTo(Category::class); }
    public function product() { return $this->belongsTo(Product::class); }
    public function questions() { return $this->belongsToMany(Question::class, 'exam_questions')->withPivot('position')->orderBy('exam_questions.position'); }
    public function attempts() { return $this->hasMany(ExamAttempt::class); }
}
