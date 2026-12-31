<?php

/*
 * Some exam boards answer only connections from India, and the website's server is abroad. This
 * script runs on a computer in India, downloads the boards' public pages and hands them to the site.
 *
 *   php send-boards.php path/to/boards.key https://studyhub-mdb-api.onrender.com/api
 *
 * The site accepts only pages signed with that private key. Keep the key out of the repository.
 */
[$_, $keyFile, $api] = $argv + [null, null, null];
$key = $keyFile && $api ? openssl_pkey_get_private((string) @file_get_contents($keyFile)) : false;
if (! $key) {
    exit("Usage: php send-boards.php path/to/boards.key https://site/api\n");
}
putenv('OPENSSL_CONF='.dirname(__DIR__).'/resources/openssl/legacy-server.cnf'); // for curl below, as in OfficialUpdates

$curl = function (array $args, ?string $input = null): array {
    $process = proc_open(['curl', '-sSL', '--proto', '=https', '--proto-redir', '=https', '--connect-timeout', '20', '--max-time', '90', ...$args], [['pipe', 'r'], ['pipe', 'w'], ['pipe', 'w']], $pipes);
    fwrite($pipes[0], (string) $input);
    fclose($pipes[0]);
    $out = stream_get_contents($pipes[1]);
    $error = trim(stream_get_contents($pipes[2]));

    return [proc_close($process), $out, $error];
};

[$code, $json, $error] = $curl(["{$api}/boards"]);
$boards = json_decode($json, true)['data'] ?? [];
if (! $boards) {
    exit("The site did not answer. {$error}\n");
}
$failed = 0;
foreach ($boards as $board) {
    [$code, $page, $error] = $curl(['-f', '--compressed', '--max-filesize', '5000000', '-A', 'Mozilla/5.0 (compatible; ExamReader)', $board['page']]);
    if ($code !== 0) {
        echo "{$board['name']}: {$error}\n";
        $failed++;

        continue;
    }
    $time = time();
    openssl_sign("{$board['name']}\n{$time}\n".hash('sha256', $page), $signature, $key, OPENSSL_ALGO_SHA256);
    [$code, $answer, $error] = $curl(['-X', 'POST', '-H', 'Content-Type: text/plain', '-H', 'Accept: application/json', '-H', "X-Time: {$time}", '-H', 'X-Signature: '.base64_encode($signature), '--data-binary', '@-', "{$api}/boards/".rawurlencode($board['name'])], $page);
    $ok = json_decode($answer, true)['success'] ?? false;
    $failed += $ok ? 0 : 1;
    echo "{$board['name']}: ".(json_decode($answer, true)['message'] ?? $error)."\n";
}
exit($failed ? 1 : 0);
