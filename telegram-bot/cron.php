<?php
// Har daqiqada: * * * * * php /to'liq/yo'l/cron.php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require __DIR__ . '/lib/boot.php';
$l = fopen(__DIR__ . '/data/cron.lock', 'c');
if (!$l || !flock($l, LOCK_EX | LOCK_NB)) exit;
$until = time() + 50;
try {
    Shop::poll();
    DB::run('DELETE FROM seen_updates WHERE at<?', [time() - 172800]);
    Bot::broadcast($until);
} catch (Throwable $t) { log_err((string)$t); }
