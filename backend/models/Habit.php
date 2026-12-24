<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Services\ApiException;
use Habit\Services\Validator;

final class Habit
{
    private const FREQUENCIES = ['daily', 'weekdays', 'weekly'];
    public const MAX_PER_USER = 200;

    /** @return list<array<string,mixed>> */
    public static function all(int $userId): array
    {
        $rows = DB::run(
            'SELECT h.*, r.reminder_time, r.weekdays AS reminder_weekdays, r.is_enabled AS reminder_enabled
               FROM habits h LEFT JOIN habit_reminders r ON r.habit_id = h.id
              WHERE h.user_id = ? ORDER BY h.position, h.created_at, h.id',
            [$userId],
        )->fetchAll();
        return array_map(static fn (array $r): array => [
            'id' => $r['id'],
            'title' => $r['title'],
            'description' => $r['description'],
            'icon' => $r['icon'],
            'color' => $r['color'],
            'frequency' => $r['frequency'],
            'weekdays' => self::days($r['weekdays']),
            'weekly_target' => (int) $r['weekly_target'],
            'target' => (int) $r['target'],
            'start_date' => $r['start_date'],
            'schedule_history' => json_decode($r['schedule_history'], true) ?: [],
            'position' => (int) $r['position'],
            'is_active' => (bool) $r['is_active'],
            'reminder_enabled' => (bool) $r['reminder_enabled'],
            'reminder_time' => substr($r['reminder_time'] ?? '09:00', 0, 5),
            'reminder_weekdays' => self::days($r['reminder_weekdays'] ?? '1,2,3,4,5,6,7'),
        ], $rows);
    }

    /**
     * Validates client input into column values.
     * @param array<mixed> $data
     * @return array<string,mixed>
     */
    public static function parse(array $data): array
    {
        $v = new Validator($data);
        $history = [];
        foreach ($v->rows('schedule_history', Validator::MAX_IMPORT_HISTORY) as $row) {
            $h = new Validator($row);
            $history[] = [
                'until' => $h->date('until'),
                'active' => $h->bool('active', true),
                'frequency' => $h->enum('frequency', self::FREQUENCIES, 'daily'),
                'weekdays' => self::days($h->weekdays('weekdays')),
                'weekly_target' => $h->int('weekly_target', 1, 7, 3),
            ];
        }
        usort($history, static fn (array $a, array $b): int => $a['until'] <=> $b['until']);
        return [
            'title' => $v->string('title', 80, 'Odat nomi'),
            'description' => $v->string('description', 500, 'Tavsif', false),
            'icon' => $v->slug('icon', 'target'),
            'color' => $v->color('color'),
            'frequency' => $v->enum('frequency', self::FREQUENCIES, 'daily'),
            'weekdays' => $v->weekdays('weekdays'),
            'weekly_target' => $v->int('weekly_target', 1, 7, 3),
            'target' => $v->int('target', 1, 100, 1),
            'start_date' => $v->date('start_date'),
            'schedule_history' => json_encode($history, JSON_THROW_ON_ERROR),
            'position' => $v->int('position', 0, 1_000_000, 0),
            'is_active' => (int) $v->bool('is_active', true),
            'reminder' => [
                'time' => $v->time('reminder_time', '09:00'),
                'weekdays' => $v->weekdays('reminder_weekdays'),
                'enabled' => (int) $v->bool('reminder_enabled', false),
            ],
        ];
    }

    /** @param array<string,mixed> $h output of parse() */
    public static function insert(int $userId, string $id, array $h): void
    {
        $reminder = $h['reminder'];
        unset($h['reminder']);
        $cols = array_keys($h);
        DB::run(
            'INSERT INTO habits (id, user_id, ' . implode(', ', $cols) . ') VALUES (?, ?' . str_repeat(', ?', count($cols)) . ')',
            [$id, $userId, ...array_values($h)],
        );
        self::saveReminder($userId, $id, $reminder);
    }

    /** Create or update; idempotent, so an offline queue may safely replay it. @param array<mixed> $data */
    public static function put(int $userId, string $id, array $data): void
    {
        $h = self::parse($data);
        DB::transaction(static function () use ($userId, $id, $h): void {
            $owner = DB::run('SELECT user_id FROM habits WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
            if ($owner === false) {
                if ((int) DB::run('SELECT COUNT(*) FROM habits WHERE user_id = ?', [$userId])->fetchColumn() >= self::MAX_PER_USER) {
                    throw new ApiException(422, 'limit', 'Odatlar soni chegaraga yetdi.');
                }
                self::insert($userId, $id, $h);
                return;
            }
            if ((int) $owner !== $userId) {
                throw ApiException::notFound('Odat topilmadi.');
            }
            $reminder = $h['reminder'];
            // Order is changed only through reorder(), so a stale edit cannot undo it.
            unset($h['reminder'], $h['position']);
            DB::run(
                'UPDATE habits SET ' . implode(' = ?, ', array_keys($h)) . ' = ? WHERE id = ? AND user_id = ?',
                [...array_values($h), $id, $userId],
            );
            self::saveReminder($userId, $id, $reminder);
        });
    }

    public static function delete(int $userId, string $id): void
    {
        DB::run('DELETE FROM habits WHERE id = ? AND user_id = ?', [$id, $userId]);
    }

    /** @param list<string> $ids */
    public static function reorder(int $userId, array $ids): void
    {
        DB::transaction(static function () use ($userId, $ids): void {
            $st = DB::pdo()->prepare('UPDATE habits SET position = ? WHERE id = ? AND user_id = ?');
            foreach ($ids as $i => $id) {
                $st->execute([$i, $id, $userId]);
            }
        });
    }

    /** @param array{time:string,weekdays:string,enabled:int} $r */
    private static function saveReminder(int $userId, string $habitId, array $r): void
    {
        DB::run(
            'INSERT INTO habit_reminders (habit_id, user_id, reminder_time, weekdays, is_enabled) VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE reminder_time = VALUES(reminder_time), weekdays = VALUES(weekdays), is_enabled = VALUES(is_enabled)',
            [$habitId, $userId, $r['time'], $r['weekdays'], $r['enabled']],
        );
    }

    /** @return list<int> */
    public static function days(string $csv): array
    {
        return array_map('intval', explode(',', $csv));
    }
}
