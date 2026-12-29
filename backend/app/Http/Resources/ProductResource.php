<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'price' => (float) $this->price,
            'currency' => $this->currency,
            // ?v= busts the year-long media cache when the image is replaced.
            'thumbnail_url' => $this->thumbnail_mime ? url("/media/products/{$this->id}/thumbnail").'?v='.$this->updated_at?->timestamp : null,
            'status' => $this->status,
            'type' => $this->type,
            'subject' => $this->subject,
            'topic' => $this->topic,
            'language' => $this->language ?? 'en',
            'author_name' => $this->author_name,
            'original_price' => $this->original_price ? (float) $this->original_price : null,
            'is_free' => (float) $this->price <= 0,
            'is_physical' => $this->resource->isPhysical(),
            'featured' => (bool) $this->featured,
            'access_days' => $this->access_days,
            'preview_pages' => (int) $this->preview_pages,
            'file_version' => (int) ($this->file_version ?? 1),
            'tags' => $this->tags ?? [],
            'seo_title' => $this->seo_title,
            'seo_description' => $this->seo_description,
            'rating' => isset($this->reviews_avg_rating) ? round((float) $this->reviews_avg_rating, 1) : null,
            'reviews_count' => $this->when(isset($this->reviews_count), $this->reviews_count),
            'exams_count' => $this->when(isset($this->exams_count), $this->exams_count),
            'includes' => $this->whenLoaded('bundleProducts', fn () => $this->bundleProducts->map(fn ($p) => $p->only('id', 'name', 'slug', 'type'))),
            'has_file' => (bool) $this->product_file, // never expose the actual path/url
            'downloadable' => (bool) $this->downloadable, // false = read online only
            'category' => new CategoryResource($this->whenLoaded('category')),
            'created_by' => $this->creator?->name,
            'is_purchased' => $this->when(
                $user !== null,
                // Only digital (downloadable) products are "owned" — physical ones can be re-ordered.
                fn () => ! $this->resource->isPhysical() && $this->isPurchasedBy($user)
            ),
            'sales_count' => $this->when(isset($this->order_items_count), $this->order_items_count),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
