<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A year of headlines for exams. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('current_affairs', function (Blueprint $t) {
            $t->id();
            $t->string('source', 10); // own, wiki or pib
            $t->string('page', 120)->index(); // what it was read from, so that a page can be read again
            $t->string('lang', 3)->index(); // all, en or hi
            $t->string('topic', 20)->index();
            $t->date('happened_on')->index();
            $t->json('texts'); // {"en": "...", "hi": "...", "pa": "..."}
            $t->string('url', 500);
            $t->char('hash', 64)->unique();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('current_affairs');
    }
};
