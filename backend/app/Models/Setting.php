<?php

namespace App\Models;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

/**
 * Simple key/value store for admin-editable settings that shouldn't
 * require a redeploy to change (unlike .env / config()).
 */
class Setting extends Model
{
    protected $fillable = ['key', 'value'];

    public static function get(string $key, mixed $default = null): mixed
    {
        return static::where('key', $key)->value('value') ?? $default;
    }

    public static function set(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => (string) $value]);
    }

    /** A key or password, stored encrypted with APP_KEY. Null when missing or no longer readable. */
    public static function secret(string $key): ?string
    {
        try {
            return ($value = static::get($key)) ? Crypt::decryptString($value) : null;
        } catch (DecryptException) {
            return null;
        }
    }

    public static function setSecret(string $key, string $value): void
    {
        static::set($key, Crypt::encryptString($value));
    }
}
