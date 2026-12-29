<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** StudyHub phase 3: question bank, exams, attempts, daily quiz, XP and streaks. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $t->string('type', 14); // single | multiple | true_false | numerical | fill | assertion | match
            $t->string('subject', 120)->index();
            $t->string('topic', 160)->nullable();
            $t->string('difficulty', 8)->default('medium')->index();
            $t->text('passage')->nullable();
            $t->text('body');
            $t->json('options')->nullable();  // [{key, text}]
            $t->json('correct');              // option keys, or accepted answers
            $t->decimal('tolerance', 12, 4)->default(0);
            $t->text('explanation')->nullable();
            $t->boolean('in_daily_pool')->default(true)->index();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('exams', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('product_id')->nullable()->constrained()->nullOnDelete(); // set = only buyers may attempt
            $t->string('title', 200);
            $t->string('slug')->unique();
            $t->text('instructions')->nullable();
            $t->string('kind', 10)->default('full')->index(); // full | subject | topic | daily
            $t->date('quiz_date')->nullable()->unique();
            $t->string('subject', 120)->nullable();
            $t->string('difficulty', 8)->default('medium');
            $t->unsignedInteger('duration_minutes');
            $t->decimal('marks_correct', 6, 2)->default(1);
            $t->decimal('marks_wrong', 6, 2)->default(0); // deducted
            $t->boolean('shuffle_questions')->default(true);
            $t->boolean('shuffle_options')->default(true);
            $t->unsignedInteger('max_attempts')->nullable();
            $t->timestamp('opens_at')->nullable();
            $t->timestamp('closes_at')->nullable();
            $t->boolean('is_published')->default(false)->index();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('exam_questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('exam_id')->constrained()->cascadeOnDelete();
            $t->foreignId('question_id')->constrained()->cascadeOnDelete();
            $t->unsignedInteger('position')->default(0);
            $t->unique(['exam_id', 'question_id']);
        });
        Schema::create('exam_attempts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('exam_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('status', 12)->default('running')->index(); // running | submitted
            $t->json('paper'); // [{id, options: [keys in shown order]}] frozen at start
            $t->timestamp('started_at');
            $t->timestamp('ends_at');
            $t->timestamp('submitted_at')->nullable();
            $t->decimal('score', 8, 2)->default(0);
            $t->decimal('max_score', 8, 2)->default(0);
            $t->unsignedInteger('correct')->default(0);
            $t->unsignedInteger('wrong')->default(0);
            $t->unsignedInteger('skipped')->default(0);
            $t->timestamps();
            $t->index(['exam_id', 'status', 'score']);
            $t->index(['user_id', 'status']);
        });
        Schema::create('attempt_answers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('attempt_id')->constrained('exam_attempts')->cascadeOnDelete();
            $t->foreignId('question_id')->constrained()->cascadeOnDelete();
            $t->json('answer')->nullable();
            $t->boolean('marked')->default(false);
            $t->unsignedInteger('seconds')->default(0);
            $t->boolean('is_correct')->nullable();
            $t->decimal('marks', 6, 2)->default(0);
            $t->timestamps();
            $t->unique(['attempt_id', 'question_id']);
        });
        Schema::create('xp_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->integer('points');
            $t->string('reason', 40);
            $t->string('ref', 60);
            $t->timestamps();
            $t->unique(['user_id', 'reason', 'ref']);
            $t->index('created_at');
        });
        Schema::create('study_days', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->date('day');
            $t->unique(['user_id', 'day']);
        });
        Schema::create('study_tasks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('title', 200);
            $t->date('due_on')->nullable();
            $t->timestamp('done_at')->nullable();
            $t->timestamps();
            $t->index(['user_id', 'due_on']);
        });
    }

    public function down(): void
    {
        foreach (['study_tasks', 'study_days', 'xp_events', 'attempt_answers', 'exam_attempts', 'exam_questions', 'exams', 'questions'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
