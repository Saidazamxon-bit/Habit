<?php
declare(strict_types=1);

// Har daqiqada ishga tushiriladi:
// * * * * * /usr/bin/php /home/USER/habit-backend/cron/send_notifications.php >> /home/USER/habit-cron.log 2>&1

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/bootstrap.php';

use Habit\Notifications\Notifier;
use Habit\Notifications\Scheduler;
use Habit\Notifications\WebPush;

// Two overlapping runs would only waste work; the second one simply leaves.
$lock = fopen(sys_get_temp_dir() . '/habit-cron-' . md5(__DIR__) . '.lock', 'c');
if ($lock === false || !flock($lock, LOCK_EX | LOCK_NB)) {
    exit(0);
}

$push = WebPush::fromEnv();
if ($push === null) {
    fwrite(STDERR, "VAPID kalitlari sozlanmagan (backend/.env).\n");
    exit(1);
}

try {
    $sent = (new Scheduler(new Notifier($push)))->run(new DateTimeImmutable('now', new DateTimeZone('UTC')));
    if ($sent > 0) {
        echo gmdate('c') . " yuborildi: $sent\n";
    }
} catch (Throwable $e) {
    fwrite(STDERR, gmdate('c') . ' ' . $e->getMessage() . "\n");
    exit(1);
}
