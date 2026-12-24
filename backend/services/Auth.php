<?php
declare(strict_types=1);

namespace Habit\Services;

use Habit\Config\Database as DB;
use Habit\Config\Env;

/** Opaque session tokens: raw value in an HttpOnly cookie, only its hash in MySQL. */
final class Auth
{
    private const COOKIE = 'habit_session';
    private const DAYS = 180;
    private const WINDOW_MIN = 15;
    private const MAX_PER_EMAIL = 10;
    private const MAX_PER_IP = 60;

    /** @return array{id:int,name:string,email:string,timezone:string} */
    public static function requireUser(): array
    {
        $token = $_COOKIE[self::COOKIE] ?? '';
        if (is_string($token) && $token !== '') {
            $hash = hash('sha256', $token);
            $row = DB::run(
                'SELECT u.id, u.name, u.email, u.timezone, s.last_used_at < UTC_TIMESTAMP() - INTERVAL 1 DAY AS stale
                   FROM sessions s JOIN users u ON u.id = s.user_id
                  WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()',
                [$hash],
            )->fetch();
            if ($row) {
                if ($row['stale']) {
                    DB::run(
                        'UPDATE sessions SET last_used_at = UTC_TIMESTAMP(), expires_at = UTC_TIMESTAMP() + INTERVAL ' . self::DAYS . ' DAY WHERE token_hash = ?',
                        [$hash],
                    );
                    self::sendCookie($token, time() + self::DAYS * 86400);
                }
                unset($row['stale']);
                $row['id'] = (int) $row['id'];
                return $row;
            }
        }
        throw new ApiException(401, 'unauthenticated', 'Iltimos, hisobingizga kiring.');
    }

    public static function startSession(int $userId): void
    {
        $token = bin2hex(random_bytes(32));
        DB::run('DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()');
        DB::run(
            'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ' . self::DAYS . ' DAY)',
            [hash('sha256', $token), $userId],
        );
        self::sendCookie($token, time() + self::DAYS * 86400);
    }

    public static function endSession(): void
    {
        $token = $_COOKIE[self::COOKIE] ?? '';
        if (is_string($token) && $token !== '') {
            DB::run('DELETE FROM sessions WHERE token_hash = ?', [hash('sha256', $token)]);
        }
        self::sendCookie('', 1);
    }

    /** After a password change every other device must sign in again. */
    public static function endOtherSessions(int $userId): void
    {
        DB::run(
            'DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?',
            [$userId, hash('sha256', (string) ($_COOKIE[self::COOKIE] ?? ''))],
        );
    }

    public static function assertNotThrottled(string $ip, string $email): void
    {
        $since = 'created_at > UTC_TIMESTAMP() - INTERVAL ' . self::WINDOW_MIN . ' MINUTE';
        $byEmail = (int) DB::run("SELECT COUNT(*) FROM login_attempts WHERE email_hash = ? AND ip = ? AND $since", [hash('sha256', $email), $ip])->fetchColumn();
        $byIp = (int) DB::run("SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND $since", [$ip])->fetchColumn();
        if ($byEmail >= self::MAX_PER_EMAIL || $byIp >= self::MAX_PER_IP) {
            throw new ApiException(429, 'throttled', 'Urinishlar soni ko‘payib ketdi. 15 daqiqadan so‘ng qayta urinib ko‘ring.');
        }
    }

    public static function recordAttempt(string $ip, string $email): void
    {
        DB::run('DELETE FROM login_attempts WHERE created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY');
        DB::run('INSERT INTO login_attempts (ip, email_hash) VALUES (?, ?)', [$ip, hash('sha256', $email)]);
    }

    public static function clearAttempts(string $ip, string $email): void
    {
        DB::run('DELETE FROM login_attempts WHERE email_hash = ? AND ip = ?', [hash('sha256', $email), $ip]);
    }

    private static function sendCookie(string $value, int $expires): void
    {
        setcookie(self::COOKIE, $value, [
            'expires' => $expires,
            'path' => '/',
            'secure' => str_starts_with(Env::get('APP_URL'), 'https://'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }
}
