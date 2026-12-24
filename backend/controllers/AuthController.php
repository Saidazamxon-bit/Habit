<?php
declare(strict_types=1);

namespace Habit\Controllers;

use Habit\Config\Database as DB;
use Habit\Models\User;
use Habit\Services\ApiException;
use Habit\Services\Auth;
use Habit\Services\Request;

final class AuthController
{
    public static function register(Request $r): array
    {
        $v = $r->validator();
        $name = $v->string('name', 80, 'Ism');
        $email = $v->email('email');
        $password = $v->password('password');
        $timezone = $v->timezone('timezone', 'Asia/Tashkent');
        Auth::assertNotThrottled($r->ip, $email);
        Auth::recordAttempt($r->ip, $email);
        $id = User::create($name, $email, $password, $timezone);
        Auth::startSession($id);
        return ['user' => compact('id', 'name', 'email', 'timezone')];
    }

    public static function login(Request $r): array
    {
        $v = $r->validator();
        $email = $v->email('email');
        $password = is_string($r->body['password'] ?? null) ? $r->body['password'] : '';
        Auth::assertNotThrottled($r->ip, $email);

        $user = User::findByEmail($email);
        // Always run one verification so timing does not reveal which emails exist.
        $hash = $user['password_hash'] ?? '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';
        if (!password_verify($password, $hash) || $user === null) {
            Auth::recordAttempt($r->ip, $email);
            throw new ApiException(422, 'invalid_credentials', 'Elektron pochta yoki parol noto‘g‘ri.');
        }
        Auth::clearAttempts($r->ip, $email);
        $id = (int) $user['id'];
        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            User::setPassword($id, $password);
        }
        Auth::startSession($id);
        return ['user' => ['id' => $id, 'name' => $user['name'], 'email' => $user['email'], 'timezone' => $user['timezone']]];
    }

    public static function logout(Request $r): ?array
    {
        // The device stops receiving this user's reminders as well.
        $endpoint = $r->body['endpoint'] ?? null;
        if (is_string($endpoint) && $endpoint !== '') {
            DB::run('DELETE FROM push_subscriptions WHERE endpoint_hash = ?', [hash('sha256', $endpoint)]);
        }
        Auth::endSession();
        return null;
    }

    public static function me(Request $r, array $user): array
    {
        return ['user' => $user];
    }

    public static function updateProfile(Request $r, array $user): array
    {
        $v = $r->validator();
        $name = $v->string('name', 80, 'Ism');
        $email = $v->email('email');
        $timezone = $v->timezone('timezone', $user['timezone']);
        if ($email !== $user['email'] && !User::passwordMatches($user['id'], self::text($r, 'password'))) {
            throw ApiException::field('password', 'Pochtani o‘zgartirish uchun joriy parolni to‘g‘ri kiriting.');
        }
        User::update($user['id'], $name, $email, $timezone);
        return ['user' => ['id' => $user['id'], 'name' => $name, 'email' => $email, 'timezone' => $timezone]];
    }

    public static function changePassword(Request $r, array $user): ?array
    {
        Auth::assertNotThrottled($r->ip, $user['email']);
        if (!User::passwordMatches($user['id'], self::text($r, 'current_password'))) {
            Auth::recordAttempt($r->ip, $user['email']);
            throw ApiException::field('current_password', 'Joriy parol noto‘g‘ri.');
        }
        User::setPassword($user['id'], $r->validator()->password('password'));
        Auth::endOtherSessions($user['id']);
        return null;
    }

    private static function text(Request $r, string $key): string
    {
        return is_string($r->body[$key] ?? null) ? $r->body[$key] : '';
    }
}
