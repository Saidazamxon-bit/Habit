<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Services\ApiException;

final class Completion
{
    /** Compact rows: [habit_id, date, count, target]. @return list<array{string,string,int,int}> */
    public static function all(int $userId): array
    {
        $rows = DB::run(
            'SELECT habit_id, completion_date, count, target FROM habit_completions WHERE user_id = ? ORDER BY completion_date',
            [$userId],
        )->fetchAll(\PDO::FETCH_NUM);
        return array_map(static fn (array $r): array => [$r[0], $r[1], (int) $r[2], (int) $r[3]], $rows);
    }

    /** Sets the absolute count for one habit on one day; 0 removes the record. */
    public static function set(int $userId, string $habitId, string $date, int $count, int $target): void
    {
        $owned = DB::run('SELECT 1 FROM habits WHERE id = ? AND user_id = ?', [$habitId, $userId])->fetchColumn();
        if (!$owned) {
            throw ApiException::notFound('Odat topilmadi.');
        }
        if ($count === 0) {
            DB::run('DELETE FROM habit_completions WHERE habit_id = ? AND completion_date = ? AND user_id = ?', [$habitId, $date, $userId]);
            return;
        }
        DB::run(
            'INSERT INTO habit_completions (user_id, habit_id, completion_date, count, target, completed_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE count = VALUES(count), target = VALUES(target), completed_at = VALUES(completed_at)',
            [$userId, $habitId, $date, $count, $target],
        );
    }
}
