<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Config\Env;
use Habit\Notifications\WebPush;
use Habit\Services\ApiException;

final class PushSubscription
{
    /** The server only ever posts to real push services, never to a client-chosen host (SSRF). */
    private const HOSTS = '/(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/';

    /** @param array<mixed> $data */
    public static function save(int $userId, array $data): void
    {
        $endpoint = $data['endpoint'] ?? null;
        $p256dh = $data['keys']['p256dh'] ?? null;
        $auth = $data['keys']['auth'] ?? null;
        if (!is_string($endpoint) || !is_string($p256dh) || !is_string($auth)
            || strlen($endpoint) > 1000 || !self::isAllowed($endpoint)) {
            throw new ApiException(422, 'validation', 'Bildirishnoma obunasi noto‘g‘ri.');
        }
        $rawKey = WebPush::b64decode($p256dh);
        if (strlen($rawKey) !== 65 || $rawKey[0] !== "\x04" || strlen(WebPush::b64decode($auth)) !== 16) {
            throw new ApiException(422, 'validation', 'Bildirishnoma kalitlari noto‘g‘ri.');
        }
        // One browser = one endpoint: if another account signs in on the device, it moves over.
        DB::run(
            'INSERT INTO push_subscriptions (user_id, endpoint, endpoint_hash, public_key, auth_token) VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), public_key = VALUES(public_key), auth_token = VALUES(auth_token)',
            [$userId, $endpoint, hash('sha256', $endpoint), $p256dh, $auth],
        );
    }

    public static function remove(int $userId, string $endpoint): void
    {
        DB::run('DELETE FROM push_subscriptions WHERE endpoint_hash = ? AND user_id = ?', [hash('sha256', $endpoint), $userId]);
    }

    /** @return list<array{id:int,endpoint:string,public_key:string,auth_token:string}> */
    public static function forUser(int $userId): array
    {
        return DB::run('SELECT id, endpoint, public_key, auth_token FROM push_subscriptions WHERE user_id = ?', [$userId])->fetchAll();
    }

    public static function deleteById(int $id): void
    {
        DB::run('DELETE FROM push_subscriptions WHERE id = ?', [$id]);
    }

    private static function isAllowed(string $endpoint): bool
    {
        // Only for automated tests against a local mock; never set in production.
        $test = Env::get('PUSH_TEST_ORIGIN');
        if ($test !== '' && Env::isDev() && str_starts_with($endpoint, $test . '/')) {
            return true;
        }
        $u = parse_url($endpoint);
        return is_array($u) && ($u['scheme'] ?? '') === 'https' && !isset($u['port']) && !isset($u['user'])
            && preg_match(self::HOSTS, strtolower($u['host'] ?? '')) === 1;
    }
}
