<?php
declare(strict_types=1);

// Ishga tushirish: php notifications/generate_vapid.php
// Chiqqan ikki qatorni backend/.env fayliga ko'chiring.

require dirname(__DIR__) . '/bootstrap.php';

use Habit\Notifications\WebPush;

if (PHP_SAPI !== 'cli') {
    exit;
}
$key = WebPush::newKey();
echo 'VAPID_PUBLIC_KEY=' . WebPush::b64encode(WebPush::rawPublic($key)) . PHP_EOL;
echo 'VAPID_PRIVATE_KEY=' . WebPush::b64encode(WebPush::rawPrivate($key)) . PHP_EOL;
