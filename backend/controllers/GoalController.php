<?php
declare(strict_types=1);

namespace Habit\Controllers;

use Habit\Models\Goal;
use Habit\Services\Request;
use Habit\Services\Validator;

final class GoalController
{
    public static function index(Request $r, array $user): array
    {
        return ['goals' => Goal::all($user['id'])];
    }

    public static function put(Request $r, array $user, array $p): ?array
    {
        Goal::put($user['id'], Validator::uuid($p['id']), $r->body);
        return null;
    }

    public static function delete(Request $r, array $user, array $p): ?array
    {
        Goal::delete($user['id'], Validator::uuid($p['id']));
        return null;
    }

    public static function putTask(Request $r, array $user, array $p): ?array
    {
        Goal::putTask($user['id'], Validator::uuid($p['id']), $r->body);
        return null;
    }

    public static function deleteTask(Request $r, array $user, array $p): ?array
    {
        Goal::deleteTask($user['id'], Validator::uuid($p['id']));
        return null;
    }
}
