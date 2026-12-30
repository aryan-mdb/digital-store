<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PushSubscription;
use App\Models\Setting;
use App\Services\Ai\Claude;
use App\Services\Notify\Emailer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Keys for the AI and for email, entered in the admin panel. They are stored encrypted and never sent back. */
class ConnectionController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly Claude $ai, private readonly Emailer $email)
    {
    }

    public function show()
    {
        return $this->success([
            'ai' => ['connected' => $this->ai->ready(), 'from_server' => (bool) config('services.anthropic.key')],
            'mail' => ['connected' => $this->email->connected(), 'ready' => $this->email->ready(), 'from' => Setting::get('mail_from'), 'name' => Setting::get('mail_name')],
            'push' => ['devices' => PushSubscription::count()],
        ]);
    }

    public function ai(Request $request)
    {
        $key = trim($request->validate(['key' => ['required', 'string', 'max:300', 'regex:/^\s*sk-ant-[\w-]+\s*$/']], ['key.regex' => 'The key should start with sk-ant-.'])['key']);
        if ($problem = $this->ai->problemWithKey($key)) {
            return $this->error($problem, ['key' => [$problem]]);
        }
        Setting::setSecret('ai_key', $key);
        AuditLog::record('connection.saved', 'ai');

        return $this->show();
    }

    /** The key counts as connected only after an email has gone out with it. */
    public function mail(Request $request)
    {
        $data = $request->validate(['key' => ['required', 'string', 'max:300', 'regex:/^\s*xkeysib-[\w-]+\s*$/'], 'from' => 'required|email|max:200', 'name' => 'nullable|string|max:80'], ['key.regex' => 'The key should start with xkeysib-. The SMTP key does not work here.']);
        try {
            DB::transaction(function () use ($data, $request) {
                Setting::setSecret('mail_key', trim($data['key']));
                Setting::set('mail_from', $data['from']);
                Setting::set('mail_name', $data['name'] ?? '');
                $this->email->send($request->user()->email, 'Email is working', 'Your site can now send emails: password codes, message alerts and exam updates.');
            });
        } catch (\Throwable $e) {
            report($e);

            return $this->error('Brevo did not accept this. Check the API key, and that the sender email is verified in Brevo.');
        }
        AuditLog::record('connection.saved', 'mail');

        return $this->show();
    }

    public function remove(string $name)
    {
        Setting::whereIn('key', $name === 'ai' ? ['ai_key', 'ai_daily'] : ['mail_key', 'mail_from', 'mail_name'])->delete();
        AuditLog::record('connection.removed', $name);

        return $this->show();
    }
}
