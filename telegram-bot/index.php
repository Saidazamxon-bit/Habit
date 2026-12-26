<?php
// Telegram webhook
if (!is_file(__DIR__ . '/config.php')) { header('Location: install.php'); exit; }
require __DIR__ . '/lib/boot.php';
if (!hash_equals(webhook_secret(), (string)($_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? ''))) { http_response_code(403); exit; }
ignore_user_abort(true);
set_time_limit(120);
$u = json_decode((string)file_get_contents('php://input'), true);
try {
    DB::upgrade();
    if (is_array($u)) Bot::handle($u);
    // Hostingda cron yo'q bo'lsa, fon ishlari xabarlar kelganda bajariladi
    if (time() - (int)DB::get('jobs_at', '0') > 120) {
        if (function_exists('fastcgi_finish_request')) { echo 'ok'; fastcgi_finish_request(); run_jobs(20); exit; }
        run_jobs(5);
    }
} catch (Throwable $t) { log_err((string)$t); }
echo 'ok';
