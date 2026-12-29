<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Question extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['options' => 'array', 'correct' => 'array', 'tolerance' => 'float', 'in_daily_pool' => 'boolean'];
    }

    public const TYPES = ['single', 'multiple', 'true_false', 'numerical', 'fill', 'assertion', 'match'];

    /** Types answered by picking one of the listed options. */
    public const CHOICE_TYPES = ['single', 'multiple', 'true_false', 'assertion', 'match'];

    public function category() { return $this->belongsTo(Category::class); }
}
