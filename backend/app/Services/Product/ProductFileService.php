<?php

namespace App\Services\Product;

use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Support\ImageOptimizer;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Handles storage of digital product files (private disk) and safe
 * cleanup of old files. Thumbnails are handled separately — see
 * thumbnailDataFromUpload() — since they're stored in the database.
 */
class ProductFileService
{
    private const FILE_DISK = 'local'; // storage/app/private — never web-served directly

    /** Files up to this size are also kept in the database, so a wiped disk can be refilled. */
    private const BACKUP_LIMIT = 8 * 1024 * 1024;

    public function __construct(private readonly PdfStamper $stamper)
    {
    }

    public function storeProductFile(UploadedFile $file): string
    {
        $path = $file->store('products/files', self::FILE_DISK);

        if ($file->getSize() <= self::BACKUP_LIMIT) {
            DB::table('product_file_backups')->insert([
                'path' => $path, 'data' => base64_encode(file_get_contents($file->getRealPath())), 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        return $path;
    }

    /** The product's file for one reader, PDFs carrying their watermark. Null when the file is missing. */
    public function respond(Product $product, User $user, bool $inline): ?Response
    {
        $bytes = $this->read($product);
        if ($bytes === null) {
            return null;
        }

        $ext = strtolower(pathinfo($product->product_file, PATHINFO_EXTENSION));
        if ($ext === 'pdf') {
            $order = OrderItem::where('product_id', $product->id)->whereHas('order', fn ($q) => $q->where('user_id', $user->id)->where('payment_status', 'paid'))
                ->with('order')->latest('id')->first()?->order?->order_number;
            $bytes = $this->stamper->watermark($bytes, implode('  |  ', array_filter([$user->email ?? $user->phone, 'ID '.$user->id, $order])));
        }

        return response($bytes, 200, [
            'Content-Type' => self::MIME[$ext] ?? 'application/octet-stream',
            'Content-Disposition' => ($inline ? 'inline' : 'attachment').'; filename="'.$product->slug.'.'.$ext.'"',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function previewResponse(Product $product): ?Response
    {
        if ($product->preview_pages < 1 || strtolower(pathinfo((string) $product->product_file, PATHINFO_EXTENSION)) !== 'pdf') {
            return null;
        }
        $bytes = $this->read($product);
        $preview = $bytes === null ? null : $this->stamper->preview($bytes, $product->preview_pages);

        return $preview === null ? null : response($preview, 200, ['Content-Type' => 'application/pdf', 'Cache-Control' => 'public, max-age=600']);
    }

    private function read(Product $product): ?string
    {
        if (! $product->product_file) {
            return null;
        }
        $disk = Storage::disk(self::FILE_DISK);
        if (! $disk->exists($product->product_file)) {
            $backup = DB::table('product_file_backups')->where('path', $product->product_file)->value('data');
            if (! $backup) {
                return null;
            }
            $disk->put($product->product_file, base64_decode($backup));
        }

        return $disk->get($product->product_file);
    }

    private const MIME = [
        'pdf' => 'application/pdf', 'epub' => 'application/epub+zip', 'zip' => 'application/zip',
        'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'mp4' => 'video/mp4',
    ];

    public function replaceProductFile(Product $product, UploadedFile $file): string
    {
        if ($product->product_file) {
            Storage::disk(self::FILE_DISK)->delete($product->product_file);
            DB::table('product_file_backups')->where('path', $product->product_file)->delete();
        }

        return $this->storeProductFile($file);
    }

    /**
     * Thumbnails are stored as bytes in the database, not on disk — the
     * app runs on a host with an ephemeral filesystem, so anything
     * written to disk is lost on the next restart/redeploy. The
     * database is a separate, persistent service.
     *
     * @return array{thumbnail_data: string, thumbnail_mime: string}
     */
    public function thumbnailDataFromUpload(UploadedFile $file): array
    {
        [$data, $mime] = ImageOptimizer::fromUpload($file);

        return [
            'thumbnail_data' => $data,
            'thumbnail_mime' => $mime,
        ];
    }

    public function deleteAll(Product $product): void
    {
        if ($product->product_file) {
            Storage::disk(self::FILE_DISK)->delete($product->product_file);
            DB::table('product_file_backups')->where('path', $product->product_file)->delete();
        }
    }
}
