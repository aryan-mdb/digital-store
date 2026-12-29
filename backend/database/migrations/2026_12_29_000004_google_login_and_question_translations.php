<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('google_id')->nullable()->unique();
            $t->boolean('has_password')->default(true); // false: joined with Google and never chose one
        });
        // {"hi": {"body", "passage", "options": {"A": …}, "explanation", "answers": […]}, "pa": {…}}
        Schema::table('questions', fn (Blueprint $t) => $t->json('translations')->nullable());
    }

    public function down(): void
    {
        Schema::table('questions', fn (Blueprint $t) => $t->dropColumn('translations'));
        Schema::table('users', function (Blueprint $t) {
            $t->dropUnique(['google_id']);
            $t->dropColumn(['google_id', 'has_password']);
        });
    }
};
