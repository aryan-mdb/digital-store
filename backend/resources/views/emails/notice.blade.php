<!DOCTYPE html>
<html>
<body style="margin:0;background:#f1f4fb;padding:24px 12px;font-family:Arial,'Noto Sans',sans-serif;color:#141a32">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#1f3dbb;color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold">{{ config('app.name') }}</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">{{ $subject }}</h1>
<p style="margin:0;font-size:16px;line-height:1.6">{!! nl2br(e($text)) !!}</p>
@if ($url)
<p style="margin:24px 0 0"><a href="{{ $url }}" style="display:inline-block;background:#2447d6;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">{{ $button ?? 'Open' }}</a></p>
@endif
</td></tr>
@if ($footer)
<tr><td style="padding:16px 24px;border-top:1px solid #dde2ee;font-size:13px;line-height:1.5;color:#59617f">{{ $footer }}</td></tr>
@endif
</table></td></tr></table>
</body>
</html>
