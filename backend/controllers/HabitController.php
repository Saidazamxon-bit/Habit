<?php
declare(strict_types=1);

namespace Habit\Controllers;

use Habit\Models\Completion;
use Habit\Models\Habit;
use Habit\Services\ApiException;
use Habit\Services\Request;
use Habit\Services\Validator;

final class HabitController
{
    public static function index(Request $r, array $user): array
    {
        return ['habits' => Habit::all($user['id'])];
    }

    public static function put(Request $r, array $user, array $p): ?array
    {
        Habit::put($user['id'], Validator::uuid($p['id']), $r->body);
        return null;
    }

    public static function delete(Request $r, array $user, array $p): ?array
    {
        Habit::delete($user['id'], Validator::uuid($p['id']));
        return null;
    }

    public static function reorder(Request $r, array $user): ?array
    {
        $ids = $r->body['ids'] ?? null;
        if (!is_array($ids) || count($ids) > Habit::MAX_PER_USER) {
            throw ApiException::field('ids', 'Tartib noto‘g‘ri yuborildi.');
        }
        Habit::reorder($user['id'], array_map(Validator::uuid(...), array_values($ids)));
        return null;
    }

    public static function complete(Request $r, array $user, array $p): ?array
    {
        $v = $r->validator();
        $date = Validator::checkDate($p['date']);
        $today = (new \DateTimeImmutable('now', new \DateTimeZone($user['timezone'])))->format('Y-m-d');
        if ($date > $today) {
            throw ApiException::field('date', 'Kelajakdagi kunni belgilab bo‘lmaydi.');
        }
        Completion::set($user['id'], Validator::uuid($p['id']), $date, $v->int('count', 0, 100, 1), $v->int('target', 1, 100, 1));
        return null;
    }
}
