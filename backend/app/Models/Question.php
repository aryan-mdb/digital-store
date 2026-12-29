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
        return ['options' => 'array', 'correct' => 'array', 'translations' => 'array', 'tolerance' => 'float', 'in_daily_pool' => 'boolean'];
    }

    public const TYPES = ['single', 'multiple', 'true_false', 'numerical', 'fill', 'assertion', 'match'];

    /** Types answered by picking one of the listed options. */
    public const CHOICE_TYPES = ['single', 'multiple', 'true_false', 'assertion', 'match'];

    /** Languages a question can be translated into; the main text is English. */
    public const LANGUAGES = ['hi', 'pa'];

    /**
     * What a student may see: never the accepted answers or explanation before the test ends.
     *
     * @return array<string, array>
     */
    public function visibleTranslations(bool $finished): array
    {
        return collect($this->translations ?? [])->map(fn ($t) => collect($t)->only(['body', 'passage', 'options', ...($finished ? ['answers', 'explanation'] : [])])->all())->all();
    }

    public function category() { return $this->belongsTo(Category::class); }
}
