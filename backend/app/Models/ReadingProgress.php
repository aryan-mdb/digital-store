<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReadingProgress extends Model
{
    protected $guarded = ['id'];
    protected $table = 'reading_progress';

    protected function casts(): array
    {
        return [];
    }

    public function product() { return $this->belongsTo(Product::class); }
}
