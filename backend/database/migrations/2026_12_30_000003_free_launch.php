<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Makes everything on the store free for the launch. The old prices are kept in
 * the settings table, and down() puts them back for products still at zero.
 */
return new class extends Migration
{
    private const PRICES = 'prices_before_free';
    private const COUPONS = 'coupons_before_free';

    /** The notes that became full courses in three languages: slug => [old summary, new summary]. */
    private const NOTES = [
        'ssc-quant-quick-notes' => ['Percentage, profit and loss, time and work, and speed: the formulas and shortcuts, one topic a page.', 'Maths tricks from basic to exam level, with solved examples and practice questions, in English, Hindi and Punjabi.'],
        'banking-reasoning-notes' => ['How to approach syllogism, coding and seating puzzles, with the traps to avoid.', 'Reasoning explained step by step, with solved examples and practice questions, in English, Hindi and Punjabi.'],
        'indian-polity-revision' => ['Constitution, Fundamental Rights, Parliament and the Schedules, ready for a last-week revision.', 'The Constitution, rights and Parliament in simple words, with memory tricks and questions, in English, Hindi and Punjabi.'],
        'punjab-gk-notes' => ['Rivers and regions, history and culture of Punjab, as asked in PSSSB and Punjab Police papers.', 'Punjab from its rivers and history to its festivals and culture, with memory tricks and questions, in English, Hindi and Punjabi.'],
        'english-error-spotting' => ['The grammar rules behind most error-spotting questions. Free for every student.', 'English grammar from the basics to error spotting, explained in English, Hindi and Punjabi.'],
    ];

    public function up(): void
    {
        $prices = DB::table('products')->where('price', '>', 0)->get(['id', 'price', 'original_price'])->keyBy('id');
        $coupons = DB::table('coupons')->where('show_on_site', true)->pluck('id');
        $this->save(self::PRICES, $prices);
        $this->save(self::COUPONS, $coupons);
        DB::table('products')->whereIn('id', $prices->keys())->update(['price' => 0, 'original_price' => null]);
        DB::table('coupons')->whereIn('id', $coupons)->update(['show_on_site' => false]);

        foreach (self::NOTES as $slug => [$old, $new]) {
            $row = DB::table('products')->where('slug', $slug)->where('product_file', "products/studyhub/{$slug}.pdf");
            (clone $row)->where('description', $old)->update(['description' => $new]);
            (clone $row)->where('short_description', $old)->update(['short_description' => $new]);
            $row->update(['language' => 'multi']);
        }
    }

    public function down(): void
    {
        foreach ($this->read(self::PRICES) as $id => $was) {
            DB::table('products')->where('id', $id)->where('price', 0)->update(['price' => $was['price'], 'original_price' => $was['original_price']]);
        }
        DB::table('coupons')->whereIn('id', $this->read(self::COUPONS))->update(['show_on_site' => true]);
        foreach (self::NOTES as $slug => [$old, $new]) {
            DB::table('products')->where('slug', $slug)->where('description', $new)->update(['description' => $old]);
            DB::table('products')->where('slug', $slug)->where('short_description', $new)->update(['short_description' => $old]);
            DB::table('products')->where('slug', $slug)->where('language', 'multi')->update(['language' => 'en']);
        }
        DB::table('settings')->whereIn('key', [self::PRICES, self::COUPONS])->delete();
    }

    private function save(string $key, $value): void
    {
        DB::table('settings')->updateOrInsert(['key' => $key], ['value' => json_encode($value), 'created_at' => now(), 'updated_at' => now()]);
    }

    private function read(string $key): array
    {
        return json_decode(DB::table('settings')->where('key', $key)->value('value') ?? '[]', true);
    }
};
