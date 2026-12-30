<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Kinds and dates for board updates, phone notifications, AI drafts and AI-written lessons. Razorpay is the only way to pay. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('official_updates', function (Blueprint $t) {
            $t->string('kind', 20)->default('notice')->index();
            $t->date('published_on')->nullable();
            $t->date('event_on')->nullable()->index(); // when the paper is held
            $t->date('apply_by')->nullable();
        });

        Schema::create('push_subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete(); // empty for visitors who only want exam updates
            $t->text('endpoint');
            $t->char('endpoint_hash', 64)->unique();
            $t->string('p256dh', 200);
            $t->string('auth', 100);
            $t->boolean('exam_updates')->default(true);
            $t->timestamps();
        });

        Schema::create('ai_drafts', function (Blueprint $t) {
            $t->id();
            $t->string('kind', 20); // questions or lesson
            $t->string('status', 20)->default('working')->index(); // working, ready, failed, published
            $t->json('input');
            $t->json('output')->nullable();
            $t->string('error', 500)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
        });

        Schema::create('lessons', function (Blueprint $t) {
            $t->id();
            $t->string('slug', 160)->unique();
            $t->string('subject', 120);
            $t->unsignedTinyInteger('level')->default(1);
            $t->json('title');
            $t->json('content');
            $t->boolean('is_published')->default(true);
            $t->timestamps();
        });

        foreach (['payment_cod_enabled' => '0', 'payment_crypto_enabled' => '0'] as $key => $value) {
            DB::table('settings')->updateOrInsert(['key' => $key], ['value' => $value, 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('lessons');
        Schema::dropIfExists('ai_drafts');
        Schema::dropIfExists('push_subscriptions');
        Schema::table('official_updates', fn (Blueprint $t) => $t->dropColumn(['kind', 'published_on', 'event_on', 'apply_by']));
    }
};
