<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Lets staff choose which coupons the website advertises. Others stay private codes. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('coupons', fn (Blueprint $t) => $t->boolean('show_on_site')->default(false));
    }

    public function down(): void
    {
        Schema::table('coupons', fn (Blueprint $t) => $t->dropColumn('show_on_site'));
    }
};
