<?php
// Har daqiqada: php /yo'l/cron.php   yoki   https://sayt.uz/bot/cron.php?key=...
require __DIR__ . '/lib/boot.php';
if (PHP_SAPI !== 'cli' && !hash_equals(substr(hash_hmac('sha256', 'cron', (string)cfg('token')), 0, 32), (string)($_GET['key'] ?? ''))) { http_response_code(403); exit; }
$web = PHP_SAPI !== 'cli';
set_time_limit(120);
DB::upgrade();
run_jobs($web ? 20 : 50);
echo "ok\n";
