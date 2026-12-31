<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The home page slides become job banners: three languages, posts, and dates after which a slide goes away by itself. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sliders', function (Blueprint $t) {
            $t->json('texts')->nullable(); // title and note, each in en, hi and pa
            $t->unsignedInteger('posts')->nullable();
            $t->boolean('is_official')->default(false); // false: reported, the notice is not out or its dates can change
            $t->date('apply_from')->nullable();
            $t->date('last_date')->nullable();
            $t->date('show_until')->nullable()->index(); // the last day the slide is shown
            $t->string('prepare_link')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('sliders', function (Blueprint $t) {
            $t->dropIndex(['show_until']);
            $t->dropColumn(['texts', 'posts', 'is_official', 'apply_from', 'last_date', 'show_until', 'prepare_link']);
        });
    }
};
