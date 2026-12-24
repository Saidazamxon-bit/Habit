<?php
declare(strict_types=1);

namespace Habit\Services;

/** Small typed readers for untrusted JSON input. Each throws a 422 on bad data. */
final class Validator
{
    public const MAX_IMPORT_HISTORY = 100;

    /** @param array<mixed> $data */
    public function __construct(private readonly array $data)
    {
    }

    public function string(string $key, int $max, string $label, bool $required = true): string
    {
        $v = $this->data[$key] ?? '';
        if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) {
            throw ApiException::field($key, "$label noto‘g‘ri kiritilgan.");
        }
        $v = trim($v);
        if ($required && $v === '') {
            throw ApiException::field($key, "$label kiritilmagan.");
        }
        if (mb_strlen($v) > $max) {
            throw ApiException::field($key, "$label $max ta belgidan oshmasligi kerak.");
        }
        return $v;
    }

    /** @param list<string> $allowed */
    public function enum(string $key, array $allowed, string $default): string
    {
        $v = $this->data[$key] ?? $default;
        if (!in_array($v, $allowed, true)) {
            throw ApiException::field($key, 'Noto‘g‘ri qiymat tanlangan.');
        }
        return $v;
    }

    public function int(string $key, int $min, int $max, int $default): int
    {
        $v = $this->data[$key] ?? $default;
        if (!is_int($v) || $v < $min || $v > $max) {
            throw ApiException::field($key, "Qiymat $min va $max oralig‘ida bo‘lishi kerak.");
        }
        return $v;
    }

    public function bool(string $key, bool $default): bool
    {
        $v = $this->data[$key] ?? $default;
        if (!is_bool($v)) {
            throw ApiException::field($key, 'Noto‘g‘ri qiymat.');
        }
        return $v;
    }

    public function date(string $key): string
    {
        return self::checkDate($this->data[$key] ?? null, $key);
    }

    public function dateOrNull(string $key): ?string
    {
        $v = $this->data[$key] ?? null;
        return $v === null ? null : self::checkDate($v, $key);
    }

    public function time(string $key, string $default): string
    {
        $v = $this->data[$key] ?? $default;
        if (!is_string($v) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $v)) {
            throw ApiException::field($key, 'Vaqt noto‘g‘ri kiritilgan.');
        }
        return $v;
    }

    /** ISO weekdays (1 = Monday) as a sorted CSV string. */
    public function weekdays(string $key): string
    {
        $v = $this->data[$key] ?? [1, 2, 3, 4, 5, 6, 7];
        if (!is_array($v) || $v === []) {
            throw ApiException::field($key, 'Kamida bitta hafta kunini tanlang.');
        }
        foreach ($v as $d) {
            if (!is_int($d) || $d < 1 || $d > 7) {
                throw ApiException::field($key, 'Hafta kunlari noto‘g‘ri.');
            }
        }
        $v = array_values(array_unique($v));
        sort($v);
        return implode(',', $v);
    }

    public function color(string $key): string
    {
        $v = $this->data[$key] ?? '#8955F6';
        if (!is_string($v) || !preg_match('/^#[0-9A-Fa-f]{6}$/', $v)) {
            throw ApiException::field($key, 'Rang noto‘g‘ri.');
        }
        return strtoupper($v);
    }

    public function slug(string $key, string $default): string
    {
        $v = $this->data[$key] ?? $default;
        if (!is_string($v) || !preg_match('/^[a-z0-9-]{1,32}$/', $v)) {
            throw ApiException::field($key, 'Belgi noto‘g‘ri.');
        }
        return $v;
    }

    public function email(string $key): string
    {
        $v = $this->string($key, 190, 'Elektron pochta');
        if (!filter_var($v, FILTER_VALIDATE_EMAIL)) {
            throw ApiException::field($key, 'Elektron pochta manzili noto‘g‘ri.');
        }
        return mb_strtolower($v);
    }

    public function password(string $key): string
    {
        $v = $this->data[$key] ?? '';
        if (!is_string($v) || mb_strlen($v) < 8) {
            throw ApiException::field($key, 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
        }
        // bcrypt silently ignores everything past 72 bytes.
        if (strlen($v) > 72) {
            throw ApiException::field($key, 'Parol juda uzun.');
        }
        return $v;
    }

    public function timezone(string $key, string $default): string
    {
        $v = $this->data[$key] ?? $default;
        if (!is_string($v) || !in_array($v, \DateTimeZone::listIdentifiers(), true)) {
            throw ApiException::field($key, 'Vaqt mintaqasi noto‘g‘ri.');
        }
        return $v;
    }

    /** @return list<array<mixed>> */
    public function rows(string $key, int $max): array
    {
        $v = $this->data[$key] ?? [];
        if (!is_array($v) || !array_is_list($v) || count($v) > $max) {
            throw ApiException::field($key, 'Ma’lumotlar noto‘g‘ri shaklda.');
        }
        foreach ($v as $row) {
            if (!is_array($row)) {
                throw ApiException::field($key, 'Ma’lumotlar noto‘g‘ri shaklda.');
            }
        }
        return $v;
    }

    public static function uuid(mixed $v): string
    {
        if (!is_string($v) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $v)) {
            throw new ApiException(422, 'validation', 'Identifikator noto‘g‘ri.');
        }
        return $v;
    }

    public static function checkDate(mixed $v, string $key = 'date'): string
    {
        if (is_string($v) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $v, $m)
            && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) && (int) $m[1] >= 2000 && (int) $m[1] <= 2200) {
            return $v;
        }
        throw ApiException::field($key, 'Sana noto‘g‘ri.');
    }
}
