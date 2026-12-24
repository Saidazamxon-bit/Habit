<?php
declare(strict_types=1);

namespace Habit\Config;

/** Reads settings from real environment variables first, then backend/.env. */
final class Env
{
    /** @var array<string,string>|null */
    private static ?array $file = null;

    public static function get(string $key, string $default = ''): string
    {
        $real = getenv($key);
        if ($real !== false && $real !== '') {
            return $real;
        }
        self::$file ??= self::load(dirname(__DIR__) . '/.env');
        $value = self::$file[$key] ?? '';
        return $value !== '' ? $value : $default;
    }

    public static function isDev(): bool
    {
        return self::get('APP_ENV', 'production') === 'development';
    }

    /** @return array<string,string> */
    private static function load(string $path): array
    {
        $out = [];
        if (!is_readable($path)) {
            return $out;
        }
        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = array_map('trim', explode('=', $line, 2));
            if (strlen($v) >= 2 && ($v[0] === '"' || $v[0] === "'") && $v[-1] === $v[0]) {
                $v = substr($v, 1, -1);
            }
            $out[$k] = $v;
        }
        return $out;
    }
}
