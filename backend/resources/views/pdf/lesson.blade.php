<style>
    h1 { font-size: 24pt; margin: 0; color: #ffffff; }
    h2 { font-size: 15pt; margin: 14pt 0 4pt; color: #1f3dbb; }
    p { margin: 0 0 5pt; line-height: 1.5; }
    .cover { background: #1f3dbb; color: #ffffff; padding: 16pt 18pt; }
    .example { background: #f1f4fb; padding: 7pt 10pt; margin: 4pt 0; }
    .remember { background: #ffe14d; padding: 7pt 10pt; margin: 4pt 0; font-weight: bold; }
</style>
<div class="cover"><h1>{{ $title }}</h1><p style="color:#ffffff;margin:4pt 0 0">{{ $subject }} · {{ $level }}</p></div>
@foreach ($slides as $i => $s)
    <h2>{{ $i + 1 }}. {{ $pick($s['h']) }}</h2>
    @foreach ($s['l'] as $line)<p>{{ $pick($line) }}</p>@endforeach
    @if (! empty($s['x']))<div class="example"><b>{{ $words['example'] }}</b>@foreach ($s['x'] as $x)<br>{{ $pick($x) }}@endforeach</div>@endif
    @if (! empty($s['k']))<div class="remember">{{ $words['remember'] }}: {{ $pick($s['k']) }}</div>@endif
@endforeach
<h2>{{ $words['quiz'] }}</h2>
@foreach ($quiz as $i => $q)
    <p><b>{{ $i + 1 }}. {{ $pick($q[0]) }}</b><br>@foreach ($q[1] as $j => $o)({{ chr(65 + $j) }}) {{ $pick($o) }} &nbsp; @endforeach</p>
@endforeach
<p>{{ $words['answers'] }}: @foreach ($quiz as $i => $q){{ $i + 1 }}-{{ chr(65 + $q[2]) }}{{ $loop->last ? '' : ', ' }}@endforeach</p>
