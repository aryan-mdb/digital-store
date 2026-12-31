<?php

namespace App\Models;

use App\Services\Study\Progress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** A job banner on the home page. */
class Slider extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['image_data'];

    protected function casts(): array
    {
        return ['texts' => 'array', 'is_active' => 'boolean', 'is_official' => 'boolean', 'sort_order' => 'integer', 'posts' => 'integer'];
    }

    protected static function booted(): void
    {
        // After the last date to apply there is nothing left to show.
        static::saving(function (Slider $s) {
            $s->last_date && $s->show_until = $s->last_date;
        });
    }

    /** On the home page today. The date is checked on every visit, so an old slide needs nobody to remove it. */
    public function scopeShowing(Builder $q): void
    {
        $q->whereNotNull('texts')->where('is_active', true)->whereDate('show_until', '>=', Progress::today()->toDateString());
    }
}
