<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product_name' => $this->product?->name,
            'thumbnail_url' => $this->product ? (new ProductResource($this->product))->toArray($request)['thumbnail_url'] : null,
            'price' => (float) $this->price,
            'quantity' => $this->quantity,
            'is_physical' => (bool) $this->product?->isPhysical(),
            'slug' => $this->product?->slug,
            'type' => $this->product?->type,
            'access_expires_at' => $this->access_expires_at,
            // can_download = may open the file at all; downloadable = may also save it (false = read online only).
            'can_download' => ($this->order?->isPaid() ?? false) && (bool) $this->product?->product_file
                && (! $this->access_expires_at || $this->access_expires_at->isFuture()),
            'downloadable' => (bool) ($this->product?->downloadable ?? true),
        ];
    }
}
