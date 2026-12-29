<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentProfile extends Model
{
    protected $guarded = ['id'];
    protected $hidden = ['avatar_data'];

    protected function casts(): array
    {
        return ['interests' => 'array', 'notification_prefs' => 'array', 'allow_messages' => 'boolean', 'show_on_leaderboard' => 'boolean'];
    }

    public function user() { return $this->belongsTo(User::class); }
}
