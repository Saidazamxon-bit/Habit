<?php
declare(strict_types=1);

namespace Habit\Notifications;

use DateTimeImmutable;
use DateTimeZone;
use Habit\Config\Database as DB;
use Habit\Models\Habit;

/** Decides which reminders are due right now. Run once a minute by cron. */
final class Scheduler
{
    /** A late cron run (or a failed send) still delivers within this many minutes. */
    private const WINDOW_MINUTES = 15;

    public function __construct(private readonly Notifier $notifier)
    {
    }

    /** @return int number of notifications delivered */
    public function run(DateTimeImmutable $nowUtc): int
    {
        DB::run('DELETE FROM notification_log WHERE created_at < UTC_TIMESTAMP() - INTERVAL 7 DAY');
        $sent = 0;
        $users = DB::run(
            'SELECT s.*, u.timezone,
                    EXISTS (SELECT 1 FROM habits h WHERE h.user_id = u.id AND h.is_active = 1) AS has_habits
               FROM notification_settings s JOIN users u ON u.id = s.user_id
              WHERE s.enabled = 1 AND EXISTS (SELECT 1 FROM push_subscriptions p WHERE p.user_id = u.id)',
        )->fetchAll();

        foreach ($users as $u) {
            $userId = (int) $u['user_id'];
            $now = $nowUtc->setTimezone(new DateTimeZone($u['timezone']));

            if ($u['has_habits']) {
                foreach (['morning', 'evening'] as $kind) {
                    if (!$u[$kind . '_enabled']) {
                        continue;
                    }
                    $date = self::dueDate($now, $u[$kind . '_time'], Habit::days($u[$kind . '_weekdays']));
                    if ($date !== null) {
                        $payload = $kind === 'morning' ? Notifier::morning() : Notifier::evening();
                        $sent += $this->once($userId, "$kind:$date:" . $u[$kind . '_time'], $payload);
                    }
                }
            }
            if ($u['habits_enabled']) {
                $sent += $this->habitReminders($userId, $now);
            }
        }
        return $sent;
    }

    private function habitReminders(int $userId, DateTimeImmutable $now): int
    {
        $sent = 0;
        $rows = DB::run(
            'SELECT h.id, h.title, h.icon, h.frequency, h.weekdays, h.weekly_target, h.start_date, r.reminder_time, r.weekdays AS reminder_weekdays
               FROM habit_reminders r JOIN habits h ON h.id = r.habit_id
              WHERE r.user_id = ? AND r.is_enabled = 1 AND h.is_active = 1',
            [$userId],
        )->fetchAll();
        foreach ($rows as $h) {
            $date = self::dueDate($now, $h['reminder_time'], Habit::days($h['reminder_weekdays']));
            if ($date !== null && $h['start_date'] <= $date && $this->stillToDo($h, $date)) {
                $sent += $this->once($userId, "habit:{$h['id']}:$date:" . substr($h['reminder_time'], 0, 5), Notifier::habit($h));
            }
        }
        return $sent;
    }

    /** No nagging about a habit that is not planned today or is already done. @param array<string,mixed> $h */
    private function stillToDo(array $h, string $date): bool
    {
        $day = new DateTimeImmutable($date);
        if ($h['frequency'] === 'weekdays' && !in_array((int) $day->format('N'), Habit::days($h['weekdays']), true)) {
            return false;
        }
        $doneToday = DB::run(
            'SELECT 1 FROM habit_completions WHERE habit_id = ? AND completion_date = ? AND count >= target',
            [$h['id'], $date],
        )->fetchColumn();
        if ($doneToday) {
            return false;
        }
        if ($h['frequency'] === 'weekly') {
            $monday = $day->modify('-' . ((int) $day->format('N') - 1) . ' days')->format('Y-m-d');
            $done = (int) DB::run(
                'SELECT COUNT(*) FROM habit_completions WHERE habit_id = ? AND completion_date BETWEEN ? AND ? AND count >= target',
                [$h['id'], $monday, $date],
            )->fetchColumn();
            return $done < (int) $h['weekly_target'];
        }
        return true;
    }

    /**
     * Local date whose occurrence of $time falls inside the last WINDOW_MINUTES, or null.
     * Yesterday is checked as well, so a 23:55 reminder survives a cron run at 00:02.
     * @param list<int> $weekdays
     */
    public static function dueDate(DateTimeImmutable $now, string $time, array $weekdays): ?string
    {
        foreach (['today', 'yesterday'] as $base) {
            $at = $now->modify($base)->modify(substr($time, 0, 5));
            $age = $now->getTimestamp() - $at->getTimestamp();
            if ($age >= 0 && $age < self::WINDOW_MINUTES * 60 && in_array((int) $at->format('N'), $weekdays, true)) {
                return $at->format('Y-m-d');
            }
        }
        return null;
    }

    /** @param array<string,mixed> $payload */
    private function once(int $userId, string $key, array $payload): int
    {
        $claimed = DB::run('INSERT IGNORE INTO notification_log (user_id, dedupe_key) VALUES (?, ?)', [$userId, $key])->rowCount();
        if ($claimed === 0) {
            return 0;
        }
        $result = $this->notifier->deliver($userId, $payload);
        if ($result['retry']) {
            DB::run('DELETE FROM notification_log WHERE user_id = ? AND dedupe_key = ?', [$userId, $key]);
        }
        return $result['sent'] > 0 ? 1 : 0;
    }
}
