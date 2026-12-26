<?php
// Telegram webhook
declare(strict_types=1);
require __DIR__ . '/lib/boot.php';
if (!hash_equals(webhook_secret(), (string)($_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? ''))) { http_response_code(403); exit; }
ignore_user_abort(true);
set_time_limit(120);
$u = json_decode((string)file_get_contents('php://input'), true);
if (is_array($u)) try { Bot::handle($u); } catch (Throwable $t) { log_err((string)$t); }
echo 'ok';
