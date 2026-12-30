<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A lesson written in the admin panel. The built-in courses live in the website's own files. */
class Lesson extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['title' => 'array', 'content' => 'array', 'is_published' => 'boolean', 'level' => 'integer'];
    }
}
