<?php
declare(strict_types=1);

namespace Habit\Models;

use Habit\Config\Database as DB;
use Habit\Services\ApiException;
use Habit\Services\Validator;

final class Goal
{
    private const CATEGORIES = ['personal', 'work', 'education', 'health', 'finance'];
    private const STATUSES = ['active', 'paused', 'completed'];
    public const MAX_PER_USER = 500;
    public const MAX_TASKS = 200;

    /** @return list<array<string,mixed>> */
    public static function all(int $userId): array
    {
        $tasks = [];
        $st = DB::run(
            'SELECT t.id, t.goal_id, t.title, t.is_completed, t.position FROM goal_tasks t JOIN goals g ON g.id = t.goal_id
              WHERE g.user_id = ? ORDER BY t.position, t.id',
            [$userId],
        );
        foreach ($st as $t) {
            $tasks[$t['goal_id']][] = [
                'id' => $t['id'],
                'title' => $t['title'],
                'is_completed' => (bool) $t['is_completed'],
                'position' => (int) $t['position'],
            ];
        }
        $goals = DB::run(
            'SELECT id, title, description, category, start_date, deadline, progress, status FROM goals WHERE user_id = ? ORDER BY created_at, id',
            [$userId],
        )->fetchAll();
        return array_map(static fn (array $g): array => [
            ...$g,
            'progress' => (int) $g['progress'],
            'tasks' => $tasks[$g['id']] ?? [],
        ], $goals);
    }

    /** @param array<mixed> $data @return array<string,mixed> */
    public static function parse(array $data): array
    {
        $v = new Validator($data);
        $g = [
            'title' => $v->string('title', 120, 'Maqsad nomi'),
            'description' => $v->string('description', 1000, 'Tavsif', false),
            'category' => $v->enum('category', self::CATEGORIES, 'personal'),
            'start_date' => $v->date('start_date'),
            'deadline' => $v->dateOrNull('deadline'),
            'progress' => $v->int('progress', 0, 100, 0),
            'status' => $v->enum('status', self::STATUSES, 'active'),
        ];
        if ($g['deadline'] !== null && $g['deadline'] < $g['start_date']) {
            throw ApiException::field('deadline', 'Muddat boshlanish sanasidan oldin bo‘lishi mumkin emas.');
        }
        return $g;
    }

    /** @param array<mixed> $data @return array{title:string,is_completed:int,position:int} */
    public static function parseTask(array $data): array
    {
        $v = new Validator($data);
        return [
            'title' => $v->string('title', 200, 'Vazifa nomi'),
            'is_completed' => (int) $v->bool('is_completed', false),
            'position' => $v->int('position', 0, 1_000_000, 0),
        ];
    }

    /** @param array<string,mixed> $g output of parse() */
    public static function insert(int $userId, string $id, array $g): void
    {
        $cols = array_keys($g);
        DB::run(
            'INSERT INTO goals (id, user_id, ' . implode(', ', $cols) . ') VALUES (?, ?' . str_repeat(', ?', count($cols)) . ')',
            [$id, $userId, ...array_values($g)],
        );
    }

    /** @param array{title:string,is_completed:int,position:int} $t */
    public static function insertTask(string $goalId, string $id, array $t): void
    {
        DB::run(
            'INSERT INTO goal_tasks (id, goal_id, title, is_completed, position) VALUES (?, ?, ?, ?, ?)',
            [$id, $goalId, $t['title'], $t['is_completed'], $t['position']],
        );
    }

    /** @param array<mixed> $data */
    public static function put(int $userId, string $id, array $data): void
    {
        $g = self::parse($data);
        DB::transaction(static function () use ($userId, $id, $g): void {
            $owner = DB::run('SELECT user_id FROM goals WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
            if ($owner === false) {
                if ((int) DB::run('SELECT COUNT(*) FROM goals WHERE user_id = ?', [$userId])->fetchColumn() >= self::MAX_PER_USER) {
                    throw new ApiException(422, 'limit', 'Maqsadlar soni chegaraga yetdi.');
                }
                self::insert($userId, $id, $g);
            } elseif ((int) $owner !== $userId) {
                throw ApiException::notFound('Maqsad topilmadi.');
            } else {
                DB::run(
                    'UPDATE goals SET ' . implode(' = ?, ', array_keys($g)) . ' = ? WHERE id = ? AND user_id = ?',
                    [...array_values($g), $id, $userId],
                );
            }
            self::recalculate($id);
        });
    }

    public static function delete(int $userId, string $id): void
    {
        DB::run('DELETE FROM goals WHERE id = ? AND user_id = ?', [$id, $userId]);
    }

    /** @param array<mixed> $data */
    public static function putTask(int $userId, string $taskId, array $data): void
    {
        $t = self::parseTask($data);
        $goalId = Validator::uuid($data['goal_id'] ?? null);
        DB::transaction(static function () use ($userId, $taskId, $goalId, $t): void {
            if (!DB::run('SELECT 1 FROM goals WHERE id = ? AND user_id = ? FOR UPDATE', [$goalId, $userId])->fetchColumn()) {
                throw ApiException::notFound('Maqsad topilmadi.');
            }
            $current = DB::run('SELECT goal_id FROM goal_tasks WHERE id = ?', [$taskId])->fetchColumn();
            if ($current === false) {
                if ((int) DB::run('SELECT COUNT(*) FROM goal_tasks WHERE goal_id = ?', [$goalId])->fetchColumn() >= self::MAX_TASKS) {
                    throw new ApiException(422, 'limit', 'Vazifalar soni chegaraga yetdi.');
                }
                self::insertTask($goalId, $taskId, $t);
            } elseif ($current !== $goalId) {
                throw ApiException::notFound('Vazifa topilmadi.');
            } else {
                DB::run('UPDATE goal_tasks SET title = ?, is_completed = ?, position = ? WHERE id = ?', [$t['title'], $t['is_completed'], $t['position'], $taskId]);
            }
            self::recalculate($goalId);
        });
    }

    public static function deleteTask(int $userId, string $taskId): void
    {
        DB::transaction(static function () use ($userId, $taskId): void {
            $goalId = DB::run(
                'SELECT t.goal_id FROM goal_tasks t JOIN goals g ON g.id = t.goal_id WHERE t.id = ? AND g.user_id = ?',
                [$taskId, $userId],
            )->fetchColumn();
            if ($goalId !== false) {
                DB::run('DELETE FROM goal_tasks WHERE id = ?', [$taskId]);
                self::recalculate($goalId);
            }
        });
    }

    /**
     * With tasks, progress is the share of completed ones; without, it is what the user set.
     * 100% always means "completed". The client applies the same rule (utils/goals.ts).
     */
    public static function recalculate(string $goalId): void
    {
        $r = DB::run('SELECT COUNT(*) AS total, COALESCE(SUM(is_completed), 0) AS done FROM goal_tasks WHERE goal_id = ?', [$goalId])->fetch();
        if ((int) $r['total'] > 0) {
            DB::run('UPDATE goals SET progress = ? WHERE id = ?', [(int) round(100 * $r['done'] / $r['total']), $goalId]);
        }
        DB::run(
            "UPDATE goals SET status = CASE WHEN progress = 100 THEN 'completed' WHEN status = 'completed' THEN 'active' ELSE status END WHERE id = ?",
            [$goalId],
        );
    }
}
