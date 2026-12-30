<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A daily quiz for each exam, official exam patterns, question sources and notices from exam boards. */
return new class extends Migration
{
    public function up(): void
    {
        // {"title", "source_url", "minutes", "right", "wrong", "subjects": {"General Knowledge": 25, …}}
        Schema::table('categories', fn (Blueprint $t) => $t->json('pattern')->nullable());
        Schema::table('questions', fn (Blueprint $t) => $t->string('source', 160)->nullable()); // e.g. "SSC CGL 2023"
        Schema::table('exams', function (Blueprint $t) {
            $t->dropUnique(['quiz_date']);
            $t->unique(['quiz_date', 'category_id']); // the slug keeps the mixed quiz (no category) to one a day
        });
        Schema::create('official_updates', function (Blueprint $t) {
            $t->id();
            $t->string('board', 40);
            $t->string('title', 500);
            $t->text('url');
            $t->char('url_hash', 64)->unique();
            $t->timestamp('found_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('official_updates');
        Schema::table('exams', function (Blueprint $t) {
            $t->dropUnique(['quiz_date', 'category_id']);
            $t->unique('quiz_date');
        });
        Schema::table('questions', fn (Blueprint $t) => $t->dropColumn('source'));
        Schema::table('categories', fn (Blueprint $t) => $t->dropColumn('pattern'));
    }
};
