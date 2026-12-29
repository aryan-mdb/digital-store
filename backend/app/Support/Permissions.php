<?php

namespace App\Support;

/** Every grantable permission, and the staff roles seeded with them. */
final class Permissions
{
    public const PRODUCTS = 'products.manage';        // own products only
    public const PRODUCTS_ANY = 'products.manage_any';
    public const EXAMS = 'exams.manage';
    public const DOUBTS_VERIFY = 'doubts.verify';
    public const MODERATE = 'moderation.manage';

    public const ALL = [self::PRODUCTS, self::PRODUCTS_ANY, self::EXAMS, self::DOUBTS_VERIFY, self::MODERATE];

    public const ROLES = [
        'teacher' => ['Teacher', [self::PRODUCTS, self::EXAMS, self::DOUBTS_VERIFY]],
        'moderator' => ['Moderator', [self::MODERATE]],
    ];
}
