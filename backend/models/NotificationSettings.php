<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Services\Validator;

final class NotificationSettings
{
    /** @return array<string,mixed> */
    public static function get(int $userId): array
    {
        $r = DB::run('SELECT * FROM notification_settings WHERE user_id = ?', [$userId])->fetch();
        if (!$r) {
            DB::run('INSERT IGNORE INTO notification_settings (user_id) VALUES (?)', [$userId]);
            $r = DB::run('SELECT * FROM notification_settings WHERE user_id = ?', [$userId])->fetch();
        }
        return [
            'enabled' => (bool) $r['enabled'],
            'habits_enabled' => (bool) $r['habits_enabled'],
            'morning_enabled' => (bool) $r['morning_enabled'],
            'morning_time' => substr($r['morning_time'], 0, 5),
            'morning_weekdays' => Habit::days($r['morning_weekdays']),
            'evening_enabled' => (bool) $r['evening_enabled'],
            'evening_time' => substr($r['evening_time'], 0, 5),
            'evening_weekdays' => Habit::days($r['evening_weekdays']),
        ];
    }

    /** @param array<mixed> $data */
    public static function put(int $userId, array $data): void
    {
        $v = new Validator($data);
        $values = [
            'enabled' => (int) $v->bool('enabled', false),
            'habits_enabled' => (int) $v->bool('habits_enabled', true),
            'morning_enabled' => (int) $v->bool('morning_enabled', true),
            'morning_time' => $v->time('morning_time', '08:00'),
            'morning_weekdays' => $v->weekdays('morning_weekdays'),
            'evening_enabled' => (int) $v->bool('evening_enabled', true),
            'evening_time' => $v->time('evening_time', '21:00'),
            'evening_weekdays' => $v->weekdays('evening_weekdays'),
        ];
        self::get($userId); // make sure the row exists
        DB::run(
            'UPDATE notification_settings SET ' . implode(' = ?, ', array_keys($values)) . ' = ? WHERE user_id = ?',
            [...array_values($values), $userId],
        );
    }
}
