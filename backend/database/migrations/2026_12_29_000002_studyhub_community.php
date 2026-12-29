<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** StudyHub phase 2: communities, messaging, doubts, notifications, moderation. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('communities', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('slug')->unique();
            $t->text('description')->nullable();
            $t->text('rules')->nullable();
            $t->string('visibility', 10)->default('public')->index(); // public | private | invite
            $t->string('join_code', 16)->unique();
            $t->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('community_members', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('role', 12)->default('member'); // owner | moderator | member
            $t->string('status', 10)->default('active'); // active | pending | banned
            $t->timestamps();
            $t->unique(['community_id', 'user_id']);
            $t->index(['user_id', 'status']);
        });
        Schema::create('community_posts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('community_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 14)->default('discussion'); // announcement | discussion | resource
            $t->string('title', 200);
            $t->text('body');
            $t->boolean('pinned')->default(false);
            $t->timestamps();
            $t->softDeletes();
            $t->index(['community_id', 'created_at']);
        });

        Schema::create('conversations', function (Blueprint $t) {
            $t->id();
            $t->string('type', 10); // direct | community
            $t->string('direct_key', 50)->nullable()->unique(); // "lowId:highId" — one chat per pair
            $t->foreignId('community_id')->nullable()->unique()->constrained()->cascadeOnDelete();
            $t->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $t->string('status', 10)->default('active'); // active | pending | declined
            $t->timestamp('last_message_at')->nullable()->index();
            $t->timestamps();
        });
        Schema::create('messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('reply_to_id')->nullable()->constrained('messages')->nullOnDelete();
            $t->text('body')->nullable();
            $t->string('attachment_name')->nullable();
            $t->string('attachment_mime', 80)->nullable();
            $t->longText('attachment_data')->nullable();
            $t->boolean('pinned')->default(false);
            $t->timestamp('edited_at')->nullable();
            $t->timestamp('removed_at')->nullable();
            $t->timestamps();
            $t->index(['conversation_id', 'updated_at']);
        });
        Schema::create('conversation_users', function (Blueprint $t) {
            $t->id();
            $t->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedBigInteger('last_read_id')->default(0);
            $t->boolean('muted')->default(false);
            $t->boolean('archived')->default(false);
            $t->timestamps();
            $t->unique(['conversation_id', 'user_id']);
        });
        Schema::create('message_reactions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('message_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('emoji', 16);
            $t->timestamps();
            $t->unique(['message_id', 'user_id', 'emoji']);
        });
        Schema::create('user_blocks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('blocked_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['user_id', 'blocked_id']);
        });

        Schema::create('doubts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title', 250);
            $t->text('body');
            $t->string('subject', 120)->nullable()->index();
            $t->string('topic', 160)->nullable();
            $t->json('tags')->nullable();
            $t->longText('image_data')->nullable();
            $t->string('image_mime', 60)->nullable();
            $t->unsignedBigInteger('accepted_answer_id')->nullable();
            $t->unsignedInteger('views')->default(0);
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('doubt_answers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('doubt_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('doubt_follows', function (Blueprint $t) {
            $t->id();
            $t->foreignId('doubt_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['doubt_id', 'user_id']);
        });
        Schema::create('comments', function (Blueprint $t) {
            $t->id();
            $t->morphs('commentable');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('votes', function (Blueprint $t) {
            $t->id();
            $t->morphs('votable');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['votable_type', 'votable_id', 'user_id']);
        });

        Schema::create('user_notifications', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('type', 40);
            $t->string('title');
            $t->string('body', 500)->nullable();
            $t->string('link')->nullable();
            $t->string('dedupe_key', 120)->nullable();
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
            $t->index(['user_id', 'read_at']);
            $t->unique(['user_id', 'dedupe_key']);
        });
        Schema::create('reports', function (Blueprint $t) {
            $t->id();
            $t->morphs('reportable');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('reason', 40);
            $t->string('details', 1000)->nullable();
            $t->string('status', 12)->default('open')->index(); // open | dismissed | actioned
            $t->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['reportable_type', 'reportable_id', 'user_id']);
        });
    }

    public function down(): void
    {
        foreach (['reports', 'user_notifications', 'votes', 'comments', 'doubt_follows', 'doubt_answers', 'doubts', 'user_blocks',
            'message_reactions', 'conversation_users', 'messages', 'conversations', 'community_posts', 'community_members', 'communities'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
