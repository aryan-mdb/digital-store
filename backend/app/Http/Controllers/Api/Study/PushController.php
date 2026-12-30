<?php

namespace App\Http\Controllers\Api\Study;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\Notify\PushSender;
use Illuminate\Http\Request;

/** Turns notifications on and off for one phone or computer. */
class PushController extends Controller
{
    use ApiResponse;

    public function key(PushSender $push)
    {
        return $this->success(['key' => $push->keys()['publicKey']]);
    }

    /** Called when switched on, and again after signing in or out, so a shared phone never shows the last person's messages. */
    public function subscribe(Request $request)
    {
        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:1000', 'regex:'.PushSender::ENDPOINT],
            'keys.p256dh' => ['required', 'string', 'regex:/^[\w-]{80,100}=*$/'], 'keys.auth' => ['required', 'string', 'regex:/^[\w-]{16,40}=*$/'],
        ]);
        PushSubscription::updateOrCreate(
            ['endpoint_hash' => hash('sha256', $data['endpoint'])],
            ['endpoint' => $data['endpoint'], 'p256dh' => $data['keys']['p256dh'], 'auth' => $data['keys']['auth'], 'user_id' => $request->user()?->id],
        );

        return $this->success(null, 'Notifications are on', 201);
    }

    public function unsubscribe(Request $request)
    {
        PushSubscription::where('endpoint_hash', hash('sha256', $request->validate(['endpoint' => 'required|string|max:1000'])['endpoint']))->delete();

        return $this->success(null, 'Notifications are off');
    }

    public function test(Request $request, PushSender $push)
    {
        $sent = $push->send(PushSubscription::where('user_id', $request->user()->id)->get(), ['title' => 'Notifications are working', 'body' => 'You will see messages, answers and exam updates here.', 'link' => '/dashboard/notifications', 'tag' => 'test'], 'high');

        return $sent ? $this->success(['sent' => $sent], 'Sent') : $this->error('No phone or computer accepted it. Turn notifications off and on again.');
    }
}
