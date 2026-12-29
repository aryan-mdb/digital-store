<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    public const STATUS_ACTIVE = 'active';
    public const STATUS_INACTIVE = 'inactive';

    protected $fillable = [
        'category_id',
        'name',
        'slug',
        'description',
        'short_description',
        'price',
        'currency',
        'product_file',
        'downloadable',
        'thumbnail',
        'thumbnail_data',
        'thumbnail_mime',
        'status',
        'created_by',
        'type', 'subject', 'topic', 'language', 'author_name', 'original_price', 'featured', 'access_days',
        'preview_pages', 'file_version', 'tags', 'seo_title', 'seo_description',
    ];

    /** Digital product types. A product with no type and no file is a legacy shipped product. */
    public const TYPES = ['pdf_notes', 'ebook', 'video_course', 'audio', 'test_series', 'previous_papers', 'question_bundle', 'bundle', 'free_resource'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'original_price' => 'decimal:2',
            'downloadable' => 'boolean',
            'featured' => 'boolean',
            'tags' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Product $product) {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name).'-'.Str::random(6);
            }

            $product->currency = self::normalizeCurrency($product->currency);
        });
    }

    /**
     * Payment gateways need an ISO 4217 code, but admins naturally type
     * "₹" or "Rs" — map those (and anything unrecognised) to INR.
     */
    public static function normalizeCurrency(?string $currency): string
    {
        $value = strtoupper(trim((string) $currency));

        return match (true) {
            in_array($value, ['$', 'US$', 'USD'], true) => 'USD',
            preg_match('/^[A-Z]{3}$/', $value) === 1 => $value, // already an ISO code, e.g. INR
            default => 'INR', // ₹, Rs, Rs., rupee, empty …
        };
    }

    /**
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function isPhysical(): bool
    {
        return ! $this->type && ! $this->product_file;
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class);
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class);
    }

    /** Products included in this bundle. */
    public function bundleProducts(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(self::class, 'bundle_items', 'bundle_id', 'product_id');
    }

    /** Current, paid, unexpired and unrefunded access — bought directly or through a bundle. */
    public function isPurchasedBy(User $user): bool
    {
        return app(\App\Services\Product\ProductAccess::class)->has($user, $this);
    }
}
