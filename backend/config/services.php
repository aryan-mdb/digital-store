<?php

return [

    // Pages sent by scripts/send-boards.php must be signed with the matching private key.
    'boards' => ['public_key' => env('BOARDS_PUBLIC_KEY', 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEVj2Kcb0y9SCN3y4bOgwz+8X/hVjcfWnM33szqNEnOL/K9B6zwHBJB7L6CBEBxYDeS8wMKZJEaCv1RRQ2I/I3NA==')],
    // Public ID of the "Sign in with Google" web client. The button is hidden while this is empty.
    'google' => ['client_id' => env('GOOGLE_CLIENT_ID')],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Writes questions and lessons for the admin. Can also be saved in the admin panel.
    'anthropic' => ['key' => env('ANTHROPIC_API_KEY')],

    'razorpay' => [
        'key_id' => env('RAZORPAY_KEY_ID'),
        'key_secret' => env('RAZORPAY_KEY_SECRET'),
        'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
