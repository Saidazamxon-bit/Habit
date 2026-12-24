<?php
declare(strict_types=1);

namespace Habit\Controllers;

use Habit\Config\Env;
use Habit\Models\NotificationSettings;
use Habit\Models\PushSubscription;
use Habit\Notifications\Notifier;
use Habit\Notifications\Scheduler;
use Habit\Notifications\WebPush;
use Habit\Services\ApiException;
use Habit\Services\Request;

final class NotificationController
{
    public static function publicKey(Request $r): array
    {
        return ['public_key' => WebPush::fromEnv() ? Env::get('VAPID_PUBLIC_KEY') : null];
    }

    public static function settings(Request $r, array $user): array
    {
        return ['notifications' => NotificationSettings::get($user['id'])];
    }

    public static function putSettings(Request $r, array $user): ?array
    {
        NotificationSettings::put($user['id'], $r->body);
        return null;
    }

    public static function subscribe(Request $r, array $user): ?array
    {
        PushSubscription::save($user['id'], $r->body);
        return null;
    }

    public static function unsubscribe(Request $r, array $user): ?array
    {
        PushSubscription::remove($user['id'], is_string($r->body['endpoint'] ?? null) ? $r->body['endpoint'] : '');
        return null;
    }

    /** For hosts without a system cron: an outside scheduler calls this every minute with CRON_SECRET. */
    public static function cron(Request $r): array
    {
        $secret = Env::get('CRON_SECRET');
        if ($secret === '' || !hash_equals('Bearer ' . $secret, $_SERVER['HTTP_AUTHORIZATION'] ?? '')) {
            throw ApiException::notFound('Manzil topilmadi.');
        }
        $push = WebPush::fromEnv();
        if ($push === null) {
            throw new ApiException(503, 'push_unconfigured', 'Serverda bildirishnomalar hali sozlanmagan.');
        }
        return ['sent' => (new Scheduler(new Notifier($push)))->run(new \DateTimeImmutable('now', new \DateTimeZone('UTC')))];
    }

    public static function test(Request $r, array $user): array
    {
        $push = WebPush::fromEnv();
        if ($push === null) {
            throw new ApiException(503, 'push_unconfigured', 'Serverda bildirishnomalar hali sozlanmagan.');
        }
        $sent = (new Notifier($push))->deliver($user['id'], Notifier::test())['sent'];
        if ($sent === 0) {
            throw new ApiException(422, 'push_failed', 'Bildirishnoma yuborilmadi. Bildirishnomalarni o‘chirib, qayta yoqib ko‘ring.');
        }
        return ['sent' => $sent];
    }
}
