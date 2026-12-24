<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Services\ApiException;

final class User
{
    /** @return array<string,mixed>|null */
    public static function findByEmail(string $email): ?array
    {
        return DB::run('SELECT * FROM users WHERE email = ?', [$email])->fetch() ?: null;
    }

    public static function create(string $name, string $email, string $password, string $timezone): int
    {
        return DB::transaction(static function () use ($name, $email, $password, $timezone): int {
            try {
                DB::run(
                    'INSERT INTO users (name, email, password_hash, timezone) VALUES (?, ?, ?, ?)',
                    [$name, $email, password_hash($password, PASSWORD_DEFAULT), $timezone],
                );
            } catch (\PDOException $e) {
                self::rethrowDuplicate($e);
            }
            $id = (int) DB::pdo()->lastInsertId();
            DB::run('INSERT INTO notification_settings (user_id) VALUES (?)', [$id]);
            return $id;
        });
    }

    public static function update(int $id, string $name, string $email, string $timezone): void
    {
        try {
            DB::run('UPDATE users SET name = ?, email = ?, timezone = ? WHERE id = ?', [$name, $email, $timezone, $id]);
        } catch (\PDOException $e) {
            self::rethrowDuplicate($e);
        }
    }

    public static function passwordMatches(int $id, string $password): bool
    {
        $hash = DB::run('SELECT password_hash FROM users WHERE id = ?', [$id])->fetchColumn();
        return is_string($hash) && password_verify($password, $hash);
    }

    public static function setPassword(int $id, string $password): void
    {
        DB::run('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $id]);
    }

    private static function rethrowDuplicate(\PDOException $e): never
    {
        if (($e->errorInfo[1] ?? 0) === 1062) {
            throw ApiException::field('email', 'Bu elektron pochta bilan hisob allaqachon mavjud.');
        }
        throw $e;
    }
}
