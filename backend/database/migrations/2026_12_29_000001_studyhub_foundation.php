<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** StudyHub phase 1: roles, student profiles, marketplace, reading, audit. Additive only. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $t) {
            $t->id();
            $t->string('name', 40)->unique();
            $t->string('label', 80);
            $t->json('permissions');
            $t->timestamps();
        });
        Schema::create('role_user', function (Blueprint $t) {
            $t->id();
            $t->foreignId('role_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['role_id', 'user_id']);
        });

        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('last_seen_at')->nullable();
        });
        Schema::table('otp_challenges', function (Blueprint $t) {
            $t->string('password_hash')->nullable();
        });
        Schema::create('student_profiles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('language', 5)->default('en');
            $t->string('target_exam')->nullable();
            $t->string('qualification')->nullable();
            $t->json('interests')->nullable();
            $t->json('notification_prefs')->nullable();
            $t->boolean('allow_messages')->default(true);
            $t->boolean('show_on_leaderboard')->default(true);
            $t->longText('avatar_data')->nullable();
            $t->string('avatar_mime', 60)->nullable();
            $t->timestamps();
        });

        Schema::table('products', function (Blueprint $t) {
            $t->string('type', 30)->nullable()->index(); // null = legacy product (shipped when it has no file)
            $t->string('subject', 120)->nullable()->index();
            $t->string('topic', 160)->nullable();
            $t->string('language', 5)->default('en')->index();
            $t->string('author_name', 160)->nullable();
            $t->decimal('original_price', 12, 2)->nullable();
            $t->boolean('featured')->default(false)->index();
            $t->unsignedInteger('access_days')->nullable(); // null = lifetime
            $t->unsignedSmallInteger('preview_pages')->default(0);
            $t->unsignedInteger('file_version')->default(1);
            $t->json('tags')->nullable();
            $t->string('seo_title')->nullable();
            $t->string('seo_description', 500)->nullable();
        });
        Schema::create('bundle_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bundle_id')->constrained('products')->cascadeOnDelete();
            $t->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $t->unique(['bundle_id', 'product_id']);
        });
        // Copy of small product files, so hosts with a disposable disk can restore them.
        Schema::create('product_file_backups', function (Blueprint $t) {
            $t->id();
            $t->string('path')->unique();
            $t->longText('data');
            $t->timestamps();
        });
        Schema::create('product_reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('rating');
            $t->text('body')->nullable();
            $t->timestamps();
            $t->unique(['product_id', 'user_id']);
        });
        foreach (['wishlist_items', 'cart_items'] as $name) {
            Schema::create($name, function (Blueprint $t) {
                $t->id();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->foreignId('product_id')->constrained()->cascadeOnDelete();
                $t->timestamps();
                $t->unique(['user_id', 'product_id']);
            });
        }

        Schema::create('coupons', function (Blueprint $t) {
            $t->id();
            $t->string('code', 40)->unique();
            $t->string('type', 10); // percent | fixed
            $t->decimal('value', 12, 2);
            $t->decimal('min_amount', 12, 2)->default(0);
            $t->decimal('max_discount', 12, 2)->nullable();
            $t->unsignedInteger('max_uses')->nullable();
            $t->unsignedInteger('per_user_limit')->default(1);
            $t->timestamp('starts_at')->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });
        Schema::table('orders', function (Blueprint $t) {
            $t->foreignId('coupon_id')->nullable()->constrained()->nullOnDelete();
            $t->decimal('discount_amount', 12, 2)->default(0);
            $t->timestamp('paid_at')->nullable();
            $t->timestamp('refunded_at')->nullable();
            $t->decimal('refund_amount', 12, 2)->default(0);
            $t->string('refund_id')->nullable();
            $t->string('refund_reason', 500)->nullable();
        });
        Schema::table('order_items', function (Blueprint $t) {
            $t->timestamp('access_expires_at')->nullable();
        });
        Schema::create('payment_events', function (Blueprint $t) {
            $t->id();
            $t->string('provider', 20);
            $t->string('event_id');
            $t->string('type', 80);
            $t->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamps();
            $t->unique(['provider', 'event_id']);
        });

        Schema::create('reading_progress', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->unsignedInteger('page')->default(1);
            $t->unsignedInteger('total_pages')->default(0);
            $t->timestamps();
            $t->unique(['user_id', 'product_id']);
        });
        Schema::create('reader_notes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 10); // bookmark | note
            $t->unsignedInteger('page');
            $t->text('body')->nullable();
            $t->timestamps();
            $t->index(['user_id', 'product_id']);
        });
        Schema::create('content_access_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->string('ip', 45)->nullable();
            $t->string('user_agent')->nullable();
            $t->timestamp('created_at')->index();
        });

        Schema::create('contact_messages', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('email');
            $t->string('subject');
            $t->text('body');
            $t->timestamp('handled_at')->nullable();
            $t->timestamps();
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('action', 80)->index();
            $t->string('subject')->nullable();
            $t->json('meta')->nullable();
            $t->string('ip', 45)->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'contact_messages', 'content_access_logs', 'reader_notes', 'reading_progress', 'payment_events'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('order_items', fn (Blueprint $t) => $t->dropColumn('access_expires_at'));
        Schema::table('orders', function (Blueprint $t) {
            $t->dropConstrainedForeignId('coupon_id');
            $t->dropColumn(['discount_amount', 'paid_at', 'refunded_at', 'refund_amount', 'refund_id', 'refund_reason']);
        });
        foreach (['coupons', 'cart_items', 'wishlist_items', 'product_reviews', 'product_file_backups', 'bundle_items'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('products', function (Blueprint $t) {
            $t->dropIndex(['type']);
            $t->dropIndex(['subject']);
            $t->dropIndex(['language']);
            $t->dropIndex(['featured']);
        });
        Schema::table('products', fn (Blueprint $t) => $t->dropColumn([
            'type', 'subject', 'topic', 'language', 'author_name', 'original_price', 'featured', 'access_days',
            'preview_pages', 'file_version', 'tags', 'seo_title', 'seo_description',
        ]));
        Schema::dropIfExists('student_profiles');
        Schema::table('otp_challenges', fn (Blueprint $t) => $t->dropColumn('password_hash'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('last_seen_at'));
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('roles');
    }
};
