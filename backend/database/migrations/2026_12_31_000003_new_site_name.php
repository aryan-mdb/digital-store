<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** The site is now called AB Study Hub. Changes the old name in text that is already stored. */
return new class extends Migration
{
    private const PLACES = ['questions' => 'source', 'exams' => 'instructions', 'categories' => 'pattern', 'products' => 'author_name', 'users' => 'name'];

    public function up(): void
    {
        $this->swap('StudyHub', 'AB Study Hub');
    }

    public function down(): void
    {
        $this->swap('AB Study Hub', 'StudyHub');
    }

    private function swap(string $old, string $new): void
    {
        foreach (self::PLACES as $table => $column) {
            $text = DB::getDriverName() === 'pgsql' && $column === 'pattern' ? "{$column}::text" : $column;
            $value = "REPLACE({$text}, '{$old}', '{$new}')".($text === $column ? '' : '::json');
            $rows = DB::table($table)->whereRaw("{$text} LIKE ?", ["%{$old}%"]);
            // Among people only the first admin account carries the site's name.
            ($table === 'users' ? $rows->where('role', 'admin') : $rows)->update([$column => DB::raw($value)]);
        }
        DB::table('settings')->where('key', 'mail_name')->where('value', $old)->update(['value' => $new]);
    }
};
