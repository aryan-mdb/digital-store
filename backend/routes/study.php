<?php

/* AB Study Hub routes. Loaded by api.php, so everything here is under /api. */

use App\Http\Controllers\Api\Admin\AiController;
use App\Http\Controllers\Api\Admin\ConnectionController;
use App\Http\Controllers\Api\Admin\StudyAdminController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\Study\AccountController;
use App\Http\Controllers\Api\Study\ChatController;
use App\Http\Controllers\Api\Study\ClassroomController;
use App\Http\Controllers\Api\Study\CommunityController;
use App\Http\Controllers\Api\Study\DoubtController;
use App\Http\Controllers\Api\Study\ExamController;
use App\Http\Controllers\Api\Study\LibraryController;
use App\Http\Controllers\Api\Study\NewsController;
use App\Http\Controllers\Api\Study\PushController;
use App\Http\Controllers\Api\Study\ReportController;
use App\Http\Controllers\Api\Study\ShopController;
use App\Http\Controllers\Api\Study\StaffExamController;
use Illuminate\Support\Facades\Route;

// Public
Route::get('/products/{product}/reviews', [ShopController::class, 'reviews'])->whereNumber('product');
Route::get('/products/{product}/preview', [ShopController::class, 'preview'])->whereNumber('product')->middleware('throttle:20,1,products-preview:');
Route::get('/updates', [NewsController::class, 'updates']);
Route::get('/affairs', [NewsController::class, 'affairs']);
Route::get('/boards', [NewsController::class, 'boards']);
Route::post('/boards/{board}', [NewsController::class, 'receive'])->middleware('throttle:30,1,boards:');
Route::get('/lessons', [NewsController::class, 'lessons']);
Route::get('/lessons/{lesson:slug}', [NewsController::class, 'lesson']);
Route::get('/lessons/{lesson:slug}/pdf', [NewsController::class, 'pdf'])->middleware('throttle:10,1,lessons-pdf:');
Route::get('/push/key', [PushController::class, 'key']);
Route::post('/push/subscribe', [PushController::class, 'subscribe'])->middleware('throttle:20,1,push-subscribe:'); // visitors may follow exam news too
Route::post('/push/unsubscribe', [PushController::class, 'unsubscribe'])->middleware('throttle:20,1,push-unsubscribe:');
Route::get('/offers', [ClassroomController::class, 'offers']);
Route::get('/classes', [ClassroomController::class, 'classes']);
Route::get('/classes/{class}', [ClassroomController::class, 'show'])->whereNumber('class');
Route::get('/books/{code}', [ClassroomController::class, 'book'])->whereAlphaNumeric('code');
Route::get('/books/{code}/{chapter}', [ClassroomController::class, 'chapter'])->whereAlphaNumeric('code')->whereNumber('chapter')->middleware('throttle:20,1,books-chapter:');
Route::get('/exams', [ExamController::class, 'index']);
Route::get('/exams/{exam:slug}', [ExamController::class, 'show']);
Route::get('/daily-quiz', [ExamController::class, 'daily']);
Route::get('/leaderboard', [ExamController::class, 'leaderboard']);
Route::get('/communities', [CommunityController::class, 'index']);
Route::get('/communities/{community:slug}', [CommunityController::class, 'show']);
Route::get('/doubts', [DoubtController::class, 'index']);
Route::get('/doubts/similar', [DoubtController::class, 'similar']);
Route::get('/doubts/{doubt}', [DoubtController::class, 'show'])->whereNumber('doubt');
Route::get('/doubts/{doubt}/image', [DoubtController::class, 'image'])->whereNumber('doubt');
Route::post('/contact', [ReportController::class, 'contact'])->middleware('throttle:5,1,contact:');

// Signed in
Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/study/dashboard', [AccountController::class, 'dashboard']);
    Route::get('/study/profile', [AccountController::class, 'profile']);
    Route::put('/study/profile', [AccountController::class, 'updateProfile']);
    Route::post('/study/avatar', [AccountController::class, 'avatar'])->middleware('throttle:10,1,study-avatar:');
    Route::get('/study/devices', [AccountController::class, 'devices']);
    Route::delete('/study/devices/{token}', [AccountController::class, 'revokeDevice']);
    Route::post('/study/delete-account', [AccountController::class, 'destroy'])->middleware('throttle:5,1,study-delete-account:');
    Route::get('/study/blocks', [AccountController::class, 'blocks']);
    Route::post('/study/blocks/{user}', [AccountController::class, 'toggleBlock'])->whereNumber('user');
    Route::get('/study/tasks', [AccountController::class, 'tasks']);
    Route::post('/study/tasks', [AccountController::class, 'saveTask']);
    Route::patch('/study/tasks/{task}', [AccountController::class, 'toggleTask']);
    Route::delete('/study/tasks/{task}', [AccountController::class, 'deleteTask']);
    Route::get('/notifications', [AccountController::class, 'notifications']);
    Route::post('/notifications/read', [AccountController::class, 'readNotifications']);

    Route::post('/push/test', [PushController::class, 'test'])->middleware('throttle:5,1,push-test:');

    Route::get('/library', [LibraryController::class, 'index']);
    Route::get('/library/{product}', [LibraryController::class, 'show'])->whereNumber('product');
    Route::get('/library/{product}/file', [LibraryController::class, 'file'])->whereNumber('product')->middleware('throttle:20,1,library-file:');
    Route::put('/library/{product}/progress', [LibraryController::class, 'saveProgress'])->whereNumber('product');
    Route::post('/library/{product}/notes', [LibraryController::class, 'addNote'])->whereNumber('product');
    Route::delete('/library/notes/{note}', [LibraryController::class, 'deleteNote']);

    Route::get('/cart', [ShopController::class, 'cart']);
    Route::post('/cart', [ShopController::class, 'addToCart']);
    Route::delete('/cart/{product}', [ShopController::class, 'removeFromCart'])->whereNumber('product');
    Route::get('/wishlist', [ShopController::class, 'wishlist']);
    Route::post('/wishlist/{product}', [ShopController::class, 'toggleWishlist'])->whereNumber('product');
    Route::post('/coupons/quote', [ShopController::class, 'quoteCoupon'])->middleware('throttle:20,1,coupons-quote:');
    Route::post('/products/{product}/reviews', [ShopController::class, 'review'])->whereNumber('product');

    Route::post('/exams/{exam}/start', [ExamController::class, 'start'])->whereNumber('exam');
    Route::get('/attempts', [ExamController::class, 'history']);
    Route::get('/attempts/{attempt}', [ExamController::class, 'attempt']);
    Route::put('/attempts/{attempt}/answer', [ExamController::class, 'answer']);
    Route::post('/attempts/{attempt}/submit', [ExamController::class, 'submit']);

    Route::post('/communities', [CommunityController::class, 'store'])->middleware('throttle:5,1,communities:');
    Route::post('/communities/join-by-code', [CommunityController::class, 'joinByCode'])->middleware('throttle:10,1,communities-join-by-code:');
    Route::put('/communities/{community}', [CommunityController::class, 'update'])->whereNumber('community');
    Route::delete('/communities/{community}', [CommunityController::class, 'destroy'])->whereNumber('community');
    Route::post('/communities/{community}/join', [CommunityController::class, 'join'])->whereNumber('community');
    Route::post('/communities/{community}/leave', [CommunityController::class, 'leave'])->whereNumber('community');
    Route::get('/communities/{community}/members', [CommunityController::class, 'members'])->whereNumber('community');
    Route::patch('/communities/{community}/members/{member}', [CommunityController::class, 'manageMember'])->whereNumber('community');
    Route::get('/communities/{community}/posts', [CommunityController::class, 'posts'])->whereNumber('community');
    Route::post('/communities/{community}/posts', [CommunityController::class, 'post'])->whereNumber('community')->middleware('throttle:15,1,communities-posts:');
    Route::get('/posts/{post}', [CommunityController::class, 'showPost']);
    Route::post('/posts/{post}/comments', [CommunityController::class, 'comment'])->middleware('throttle:20,1,posts-comments:');
    Route::patch('/posts/{post}/pin', [CommunityController::class, 'pinPost']);
    Route::delete('/posts/{post}', [CommunityController::class, 'deletePost']);

    Route::get('/conversations', [ChatController::class, 'index']);
    Route::post('/conversations', [ChatController::class, 'direct'])->middleware('throttle:15,1,conversations:');
    Route::get('/conversations/people', [ChatController::class, 'people']);
    Route::get('/conversations/{conversation}/messages', [ChatController::class, 'messages']);
    Route::post('/conversations/{conversation}/messages', [ChatController::class, 'send'])->middleware('throttle:40,1,conversations-messages:');
    Route::post('/conversations/{conversation}/respond', [ChatController::class, 'respond']);
    Route::post('/conversations/{conversation}/typing', [ChatController::class, 'typing']);
    Route::patch('/conversations/{conversation}', [ChatController::class, 'settings']);
    Route::put('/messages/{message}', [ChatController::class, 'edit']);
    Route::delete('/messages/{message}', [ChatController::class, 'remove']);
    Route::post('/messages/{message}/react', [ChatController::class, 'react']);
    Route::patch('/messages/{message}/pin', [ChatController::class, 'pin']);
    Route::get('/messages/{message}/attachment', [ChatController::class, 'attachment']);

    Route::post('/doubts', [DoubtController::class, 'store'])->middleware('throttle:10,1,doubts:');
    Route::delete('/doubts/{doubt}', [DoubtController::class, 'destroy']);
    Route::post('/doubts/vote', [DoubtController::class, 'vote']);
    Route::post('/doubts/{doubt}/answers', [DoubtController::class, 'answer'])->whereNumber('doubt')->middleware('throttle:15,1,doubts-answers:');
    Route::post('/doubts/{doubt}/follow', [DoubtController::class, 'follow'])->whereNumber('doubt');
    Route::delete('/answers/{answer}', [DoubtController::class, 'destroyAnswer']);
    Route::post('/answers/{answer}/accept', [DoubtController::class, 'accept']);
    Route::post('/answers/{answer}/verify', [DoubtController::class, 'verify']);
    Route::post('/answers/{answer}/comments', [DoubtController::class, 'comment'])->middleware('throttle:20,1,answers-comments:');

    Route::post('/reports', [ReportController::class, 'store'])->middleware('throttle:10,1,reports:');
});

// Staff: teachers, moderators and admins, by permission
Route::prefix('admin')->middleware(['auth:sanctum', 'active'])->group(function () {
    Route::middleware('permission:products.manage')->group(function () {
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{product}', [ProductController::class, 'update']);
        Route::delete('/products/{product}', [ProductController::class, 'destroy']);
        Route::patch('/products/{product}/toggle-status', [ProductController::class, 'toggleStatus']);
    });
    Route::middleware('permission:exams.manage')->group(function () {
        Route::get('/questions', [StaffExamController::class, 'questions']);
        Route::post('/questions', [StaffExamController::class, 'storeQuestion']);
        Route::post('/questions/import', [StaffExamController::class, 'import']);
        Route::put('/questions/{question}', [StaffExamController::class, 'updateQuestion']);
        Route::delete('/questions/{question}', [StaffExamController::class, 'deleteQuestion']);
        Route::get('/daily-desk', [StaffExamController::class, 'desk'])->middleware('throttle:30,1,daily-desk:');
        Route::get('/exams', [StaffExamController::class, 'exams']);
        Route::post('/exams', [StaffExamController::class, 'saveExam']);
        Route::get('/exams/{id}', [StaffExamController::class, 'exam']);
        Route::put('/exams/{id}', [StaffExamController::class, 'saveExam']);
        Route::delete('/exams/{id}', [StaffExamController::class, 'deleteExam']);
    });
    Route::middleware('permission:moderation.manage')->group(function () {
        Route::get('/reports', [ReportController::class, 'queue']);
        Route::post('/reports/{report}', [ReportController::class, 'resolve']);
    });
    Route::middleware('role:admin')->group(function () {
        Route::post('/categories/{category}/pattern-mock', [StaffExamController::class, 'patternMock'])->whereNumber('category')->middleware('throttle:10,1,pattern-mock:');
        Route::get('/ai', [AiController::class, 'index']);
        Route::post('/ai/questions', [AiController::class, 'questions'])->middleware('throttle:20,60,ai-write:');
        Route::post('/ai/lessons', [AiController::class, 'lesson'])->middleware('throttle:20,60,ai-write:');
        Route::post('/ai/make', [AiController::class, 'make'])->middleware('throttle:60,60,ai-make:');
        Route::post('/ai/chat-request', [AiController::class, 'chatRequest'])->middleware('throttle:60,60,ai-chat:');
        Route::post('/ai/chat-answer', [AiController::class, 'chatAnswer'])->middleware('throttle:60,60,ai-chat:');
        Route::post('/ai/banner', [AiController::class, 'banner'])->middleware('throttle:30,60,ai-banner:');
        Route::post('/ai/banner-answer', [AiController::class, 'bannerAnswer'])->middleware('throttle:60,60,ai-chat:');
        Route::put('/ai/daily', [AiController::class, 'daily']);
        Route::get('/ai/drafts/{draft}', [AiController::class, 'draft']);
        Route::post('/ai/drafts/{draft}/publish', [AiController::class, 'publish']);
        Route::delete('/ai/drafts/{draft}', [AiController::class, 'discard']);
        Route::delete('/lessons/{lesson}', [AiController::class, 'deleteLesson'])->whereNumber('lesson');
        Route::get('/connections', [ConnectionController::class, 'show']);
        Route::put('/connections/ai', [ConnectionController::class, 'ai'])->middleware('throttle:10,1,connections:');
        Route::put('/connections/mail', [ConnectionController::class, 'mail'])->middleware('throttle:10,1,connections:');
        Route::delete('/connections/{name}', [ConnectionController::class, 'remove'])->whereIn('name', ['ai', 'mail']);

        Route::get('/coupons', [StudyAdminController::class, 'coupons']);
        Route::post('/coupons', [StudyAdminController::class, 'saveCoupon']);
        Route::put('/coupons/{coupon}', [StudyAdminController::class, 'saveCoupon']);
        Route::delete('/coupons/{coupon}', [StudyAdminController::class, 'deleteCoupon']);
        Route::post('/orders/{order}/refund', [StudyAdminController::class, 'refund']);
        Route::get('/revenue', [StudyAdminController::class, 'revenue']);
        Route::get('/roles', [StudyAdminController::class, 'roles']);
        Route::get('/contact-messages', [StudyAdminController::class, 'messages']);
        Route::patch('/contact-messages/{message}', [StudyAdminController::class, 'handleMessage']);
        Route::get('/audit-logs', [StudyAdminController::class, 'audit']);
        Route::get('/sharing-signals', [StudyAdminController::class, 'sharing']);
    });
});
