<?php
declare(strict_types=1);

namespace Habit\Controllers;

use Habit\Config\Database as DB;
use Habit\Models\Completion;
use Habit\Models\Goal;
use Habit\Models\Habit;
use Habit\Models\NotificationSettings;
use Habit\Services\ApiException;
use Habit\Services\Request;
use Habit\Services\Validator;

final class DataController
{
    /** Everything the client needs, in one consistent snapshot. */
    public static function sync(Request $r, array $user): array
    {
        return DB::transaction(static fn (): array => [
            'user' => $user,
            'habits' => Habit::all($user['id']),
            'completions' => Completion::all($user['id']),
            'goals' => Goal::all($user['id']),
            'notifications' => NotificationSettings::get($user['id']),
        ]);
    }

    public static function export(Request $r, array $user): array
    {
        return ['app' => 'HABIT', 'version' => 1, 'exported_at' => gmdate('c')]
            + array_intersect_key(self::sync($r, $user), ['habits' => 1, 'completions' => 1, 'goals' => 1, 'notifications' => 1]);
    }

    /**
     * Replaces all of the user's data with a backup, all-or-nothing.
     * New ids are issued, so a backup can also be restored into a different account.
     */
    public static function import(Request $r, array $user): array
    {
        if (($r->body['app'] ?? null) !== 'HABIT' || ($r->body['version'] ?? null) !== 1) {
            throw new ApiException(422, 'bad_backup', 'Bu HABIT zaxira fayli emas.');
        }
        $v = $r->validator();
        $habits = $v->rows('habits', Habit::MAX_PER_USER);
        $completions = $v->rows('completions', 200_000);
        $goals = $v->rows('goals', Goal::MAX_PER_USER);
        $uid = $user['id'];

        DB::transaction(static function () use ($r, $uid, $habits, $completions, $goals): void {
            self::wipe($uid);
            $ids = [];
            foreach ($habits as $h) {
                $new = self::newUuid();
                $ids[Validator::uuid($h['id'] ?? null)] = $new;
                Habit::insert($uid, $new, Habit::parse($h));
            }
            $batch = [];
            $flush = static function () use (&$batch): void {
                if ($batch !== []) {
                    DB::run(
                        'INSERT IGNORE INTO habit_completions (user_id, habit_id, completion_date, count, target) VALUES '
                        . implode(', ', array_fill(0, intdiv(count($batch), 5), '(?, ?, ?, ?, ?)')),
                        $batch,
                    );
                    $batch = [];
                }
            };
            foreach ($completions as $c) {
                $habitId = is_string($c[0] ?? null) ? ($ids[$c[0]] ?? null) : null;
                if ($habitId === null) {
                    continue;
                }
                $n = new Validator(['count' => $c[2] ?? null, 'target' => $c[3] ?? null]);
                array_push($batch, $uid, $habitId, Validator::checkDate($c[1] ?? null), $n->int('count', 1, 100, 1), $n->int('target', 1, 100, 1));
                if (count($batch) >= 2500) {
                    $flush();
                }
            }
            $flush();
            foreach ($goals as $g) {
                $id = self::newUuid();
                Goal::insert($uid, $id, Goal::parse($g));
                foreach ((new Validator($g))->rows('tasks', Goal::MAX_TASKS) as $t) {
                    Goal::insertTask($id, self::newUuid(), Goal::parseTask($t));
                }
                Goal::recalculate($id);
            }
            if (is_array($r->body['notifications'] ?? null)) {
                // Turning notifications on still needs permission on the device, so keep the current switch.
                $enabled = NotificationSettings::get($uid)['enabled'];
                NotificationSettings::put($uid, ['enabled' => $enabled] + $r->body['notifications']);
            }
        });
        return self::sync($r, $user);
    }

    public static function reset(Request $r, array $user): ?array
    {
        DB::transaction(static fn () => self::wipe($user['id']));
        return null;
    }

    private static function wipe(int $userId): void
    {
        DB::run('DELETE FROM habits WHERE user_id = ?', [$userId]); // completions and reminders cascade
        DB::run('DELETE FROM goals WHERE user_id = ?', [$userId]);
    }

    private static function newUuid(): string
    {
        $b = random_bytes(16);
        $b[6] = chr(ord($b[6]) & 0x0f | 0x40);
        $b[8] = chr(ord($b[8]) & 0x3f | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
    }
}
