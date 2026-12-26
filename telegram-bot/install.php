<?php
// Bir marta oching: jadvallarni yaratadi va webhookni ulaydi. Keyin bu faylni o'chiring.
declare(strict_types=1);
require __DIR__ . '/lib/boot.php';
header('Content-Type: text/plain; charset=utf-8');
try { DB::migrate(); echo "1. Baza tayyor\n"; }
catch (Throwable $t) { log_err((string)$t); exit("XATO: bazaga ulanib bo'lmadi. config.php dagi dsn, db_user, db_pass ni tekshiring.\n"); }
$me = Tg::raw('getMe');
if (!$me['ok']) exit("XATO: token noto'g'ri yoki Telegram'ga ulanib bo'lmadi.\n");
DB::set('bot_username', $me['result']['username']);
echo "2. Bot: @{$me['result']['username']}\n";
if (PHP_SAPI === 'cli') { $url = $argv[1] ?? ''; if ($url === '') exit("Ishlatish: php install.php https://sayt.uz/bot/index.php\n"); }
else $url = 'https://' . preg_replace('/[^\w.:-]/', '', $_SERVER['HTTP_HOST']) . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/index.php';
// Boshqa sayt nomi bilan ochib webhookni o'g'irlab bo'lmasligi uchun: ulangan bo'lsa almashtirmaydi
$cur = Tg::raw('getWebhookInfo')['result']['url'] ?? '';
if (PHP_SAPI !== 'cli' && $cur !== '' && $cur !== $url) exit("XATO: bot boshqa manzilga ulangan. Avval eski webhookni o'chiring (deleteWebhook).\n");
$r = Tg::raw('setWebhook', ['url' => $url, 'secret_token' => webhook_secret(), 'allowed_updates' => ['message', 'callback_query', 'pre_checkout_query'], 'max_connections' => 20]);
echo $r['ok'] ? "3. Webhook ulandi\n\nTAYYOR! Botga /start yuboring, keyin install.php ni o'chiring.\n" : 'XATO: ' . $r['description'] . "\n";
