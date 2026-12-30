<?php

namespace App\Http\Requests\Product;

use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'max:10'],
            'status' => ['nullable', 'in:active,inactive'],
            'thumbnail' => ['nullable', 'image', 'max:20480'],
            'product_file' => ['nullable', 'file', 'mimes:pdf,epub,zip,mp3,m4a,mp4', 'max:102400'],
            'remove_product_file' => ['sometimes', 'boolean'],
            'downloadable' => ['sometimes', 'boolean'],
            'type' => ['nullable', Rule::in(Product::TYPES)],
            'subject' => ['nullable', 'string', 'max:120'],
            'topic' => ['nullable', 'string', 'max:160'],
            'language' => ['sometimes', 'required', 'in:en,hi,pa,multi'],
            'author_name' => ['nullable', 'string', 'max:160'],
            'original_price' => ['nullable', 'numeric', 'min:0'],
            'featured' => ['sometimes', 'boolean'],
            'access_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'preview_pages' => ['sometimes', 'required', 'integer', 'min:0', 'max:20'],
            'tags' => ['nullable', 'array', 'max:12'],
            'tags.*' => ['string', 'max:40'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'bundle_product_ids' => ['nullable', 'array', 'max:50'],
            'bundle_product_ids.*' => ['integer', 'exists:products,id'],
        ];
    }
}
