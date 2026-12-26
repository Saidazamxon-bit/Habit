<?php
declare(strict_types=1);

if (!defined('BOT_CONFIG')) define('BOT_CONFIG', __DIR__ . '/../config.php');
if (!is_file(BOT_CONFIG)) { http_response_code(500); exit("config.php topilmadi\n"); }
$GLOBALS['cfg'] = require BOT_CONFIG;
date_default_timezone_set($GLOBALS['cfg']['timezone'] ?? 'Asia/Tashkent');
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('error_log', __DIR__ . '/../data/error.log');

foreach (['DB', 'Tg', 'Emoji', 'Provider', 'Shop', 'Client', 'Admin', 'Bot'] as $c) require_once __DIR__ . "/$c.php";

function cfg(string $k) { return $GLOBALS['cfg'][$k] ?? null; }
function webhook_secret(): string { return hash_hmac('sha256', 'webhook', (string)cfg('token')); }
/** config.php dagi va o'rnatish havolasi orqali qo'shilgan adminlar */
function admin_ids(): array { return array_values(array_unique(array_map('intval', array_merge((array)cfg('admin_ids'), array_filter(explode(',', DB::get('admins'))))))); }
function is_admin(int $id): bool { return in_array($id, admin_ids(), true); }
/** Fon ishlari: API holatlari, narxlar, ommaviy xabar. Bir vaqtda bittasi ishlaydi. */
function run_jobs(int $sec): void
{
    $l = fopen(__DIR__ . '/../data/cron.lock', 'c');
    if (!$l || !flock($l, LOCK_EX | LOCK_NB)) return;
    DB::set('jobs_at', (string)time());
    $until = time() + $sec;
    try {
        Shop::poll();
        if (time() - (int)DB::get('synced_at', '0') > 3600) { DB::set('synced_at', (string)time()); foreach (DB::all('SELECT * FROM providers') as $p) Provider::sync($p); }
        DB::run('DELETE FROM seen_updates WHERE at<?', [time() - 172800]);
        Bot::broadcast($until);
    } catch (Throwable $t) { log_err((string)$t); }
}
function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function money($n): string { return number_format((float)$n, 0, '.', ' ') . " so'm"; }
function cut(string $s, int $n): string { return mb_strlen($s) > $n ? mb_substr($s, 0, $n - 1) . '…' : $s; }
/** "10 000", "10.000" kabi yozuvlarni ham butun songa aylantiradi; xato bo'lsa null. */
function parse_int(string $s): ?int
{
    $s = preg_replace('/[\s.,\x{00A0}]/u', '', $s);
    return preg_match('/^-?\d{1,10}$/', (string)$s) ? (int)$s : null;
}
function log_err(string $m): void { error_log(str_replace((string)cfg('token'), '***', $m)); }
