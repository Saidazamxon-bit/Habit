<?php
declare(strict_types=1);

namespace Habit\Services;

final class Request
{
    private const MAX_BODY = 12_000_000;

    /** @param array<mixed> $body */
    private function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $body,
        public readonly string $ip,
    ) {
    }

    public static function capture(): self
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        // Everything after the last "/api" prefix, so sub-folder installs work too.
        $path = preg_replace('#^.*?/api(?:/index\.php)?(?=/|$)#', '', $path, 1) ?: '/';

        $body = [];
        if ($method !== 'GET') {
            // A cross-site page cannot send a custom header without a CORS preflight,
            // which this API never approves. Together with SameSite=Lax this stops CSRF.
            if (($_SERVER['HTTP_X_HABIT_CLIENT'] ?? '') !== 'web') {
                throw new ApiException(403, 'forbidden', 'So‘rov rad etildi.');
            }
            $raw = (string) file_get_contents('php://input', false, null, 0, self::MAX_BODY + 1);
            if (strlen($raw) > self::MAX_BODY) {
                throw new ApiException(413, 'too_large', 'Yuborilgan ma’lumot hajmi juda katta.');
            }
            if ($raw !== '') {
                $body = json_decode($raw, true, 32);
                if (!is_array($body)) {
                    throw new ApiException(400, 'bad_json', 'So‘rov noto‘g‘ri shaklda yuborildi.');
                }
            }
        }
        return new self($method, rtrim($path, '/') ?: '/', $body, self::clientIp());
    }

    private static function clientIp(): string
    {
        // On Vercel every request arrives from its proxy, which always sets x-real-ip itself.
        $ip = getenv('VERCEL') ? ($_SERVER['HTTP_X_REAL_IP'] ?? '') : '';
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : ($_SERVER['REMOTE_ADDR'] ?? '');
    }

    public function validator(): Validator
    {
        return new Validator($this->body);
    }
}
