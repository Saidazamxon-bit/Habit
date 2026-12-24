<?php
declare(strict_types=1);

// Backend tests against a throw-away database:
//   DB_NAME=habit_test DB_USER=... DB_PASSWORD=... php tests/run.php
// WARNING: every table in DB_NAME is dropped. The name must end in "_test".

require dirname(__DIR__) . '/bootstrap.php';

use Habit\Config\Database as DB;
use Habit\Config\Env;
use Habit\Notifications\Notifier;
use Habit\Notifications\Scheduler;
use Habit\Notifications\WebPush;

if (!str_ends_with(Env::get('DB_NAME'), '_test')) {
    exit("DB_NAME must end in _test\n");
}

$failed = 0;
$passed = 0;
function check(string $name, bool $ok, mixed $info = null): void
{
    global $failed, $passed;
    $ok ? $passed++ : $failed++;
    if (!$ok) {
        echo "FAIL $name " . ($info === null ? '' : json_encode($info, JSON_UNESCAPED_UNICODE)) . "\n";
    }
}

// ---------- RFC 8291 appendix A test vector ----------
$asPub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
$asKey = openssl_pkey_get_private(WebPush::privatePem(WebPush::b64decode('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), WebPush::b64decode($asPub)));
$out = WebPush::encrypt(
    'When I grow up, I want to be a watermelon',
    WebPush::b64decode('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'),
    WebPush::b64decode('BTBZMqHH6r4Tts7J_aSIgg'),
    WebPush::b64decode('DGv6ra1nlYgDCS1FRnbzlw'),
    $asKey,
);
check('RFC 8291 vector', WebPush::b64encode($out) ===
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');

// ---------- due-time logic ----------
$at = static fn (string $t) => new DateTimeImmutable($t, new DateTimeZone('Asia/Tashkent'));
$all = [1, 2, 3, 4, 5, 6, 7];
check('due exactly', Scheduler::dueDate($at('2026-12-24 08:00:00'), '08:00:00', $all) === '2026-12-24');
check('due late', Scheduler::dueDate($at('2026-12-24 08:14:59'), '08:00:00', $all) === '2026-12-24');
check('window over', Scheduler::dueDate($at('2026-12-24 08:15:00'), '08:00:00', $all) === null);
check('not yet', Scheduler::dueDate($at('2026-12-24 07:59:59'), '08:00:00', $all) === null);
check('weekday off', Scheduler::dueDate($at('2026-12-24 08:00:00'), '08:00:00', [1, 2, 3]) === null);
check('across midnight', Scheduler::dueDate($at('2026-12-25 00:03:00'), '23:55:00', [4]) === '2026-12-24');

// ---------- fresh database, API server, fake push service ----------
DB::run('SET FOREIGN_KEY_CHECKS = 0');
foreach (DB::run('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $t) {
    DB::run("DROP TABLE `$t`");
}
DB::run('SET FOREIGN_KEY_CHECKS = 1');
$schema = preg_replace('/--.*$/m', '', file_get_contents(dirname(__DIR__) . '/database/schema.sql'));
foreach (array_filter(array_map('trim', explode(';', $schema))) as $sql) {
    DB::pdo()->exec($sql);
}

$log = tempnam(sys_get_temp_dir(), 'habitpush');
$vapid = WebPush::newKey();
$env = [
    'VAPID_PUBLIC_KEY' => WebPush::b64encode(WebPush::rawPublic($vapid)),
    'VAPID_PRIVATE_KEY' => WebPush::b64encode(WebPush::rawPrivate($vapid)),
    'VAPID_SUBJECT' => 'mailto:test@example.uz',
    'APP_ENV' => 'development',
    'CRON_SECRET' => 'maxfiy',
    'PUSH_TEST_ORIGIN' => 'http://127.0.0.1:8792',
    'MOCK_LOG' => $log,
];
foreach ($env as $k => $v) {
    putenv("$k=$v");
}
$null = ['file', '/dev/null', 'w'];
$procs = [
    proc_open([PHP_BINARY, '-S', '127.0.0.1:8791', dirname(__DIR__) . '/api/index.php'], [1 => $null, 2 => $null], $p1),
    proc_open([PHP_BINARY, '-S', '127.0.0.1:8792', __DIR__ . '/mock_push.php'], [1 => $null, 2 => $null], $p2),
];
register_shutdown_function(static function () use ($procs, $log): void {
    foreach ($procs as $p) {
        proc_terminate($p);
    }
    @unlink($log);
});
for ($i = 0; $i < 50 && (!@fsockopen('127.0.0.1', 8791) || !@fsockopen('127.0.0.1', 8792)); $i++) {
    usleep(100_000);
}

final class Client
{
    private string $cookie = '';

    /** @return array{int,mixed} */
    public function call(string $method, string $path, ?array $body = null, bool $header = true): array
    {
        $c = curl_init('http://127.0.0.1:8791/api' . $path);
        curl_setopt_array($c, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', ...($header ? ['X-Habit-Client: web'] : []), ...($this->cookie ? ["Cookie: $this->cookie"] : [])],
            CURLOPT_HEADERFUNCTION => function ($c, string $h): int {
                if (preg_match('/^Set-Cookie: (habit_session=[^;]*)/i', $h, $m)) {
                    $this->cookie = $m[1];
                }
                return strlen($h);
            },
        ] + ($body === null ? [] : [CURLOPT_POSTFIELDS => json_encode($body)]));
        $r = curl_exec($c);
        return [curl_getinfo($c, CURLINFO_RESPONSE_CODE), json_decode((string) $r, true)];
    }
}
function uuid(int $n): string
{
    return sprintf('00000000-0000-4000-8000-%012d', $n);
}

$a = new Client();
$b = new Client();
$today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Tashkent')))->format('Y-m-d');
$start = '2026-01-01';

// auth
check('sync needs login', $a->call('GET', '/sync')[0] === 401);
check('csrf header required', $a->call('POST', '/auth/register', ['name' => 'A'], false)[0] === 403);
check('weak password', $a->call('POST', '/auth/register', ['name' => 'A', 'email' => 'a@x.uz', 'password' => '123'])[0] === 422);
check('register', $a->call('POST', '/auth/register', ['name' => 'Aziz', 'email' => 'A@x.uz', 'password' => 'parol12345'])[0] === 200);
check('duplicate email', $b->call('POST', '/auth/register', ['name' => 'B', 'email' => 'a@x.uz', 'password' => 'parol12345'])[0] === 422);
check('register b', $b->call('POST', '/auth/register', ['name' => 'Bek', 'email' => 'b@x.uz', 'password' => 'parol12345'])[0] === 200);
check('wrong password', (new Client())->call('POST', '/auth/login', ['email' => 'a@x.uz', 'password' => 'xato'])[0] === 422);
$c = new Client();
check('login', $c->call('POST', '/auth/login', ['email' => 'a@x.uz', 'password' => 'parol12345'])[0] === 200);
check('change password', $a->call('PUT', '/profile/password', ['current_password' => 'parol12345', 'password' => 'yangi12345'])[0] === 204);
check('other sessions ended', $c->call('GET', '/auth/me')[0] === 401);
check('own session kept', $a->call('GET', '/auth/me')[0] === 200);
check('email change needs password', $a->call('PUT', '/profile', ['name' => 'Aziz', 'email' => 'z@x.uz'])[0] === 422);

// habits
$habit = ['title' => 'Kitob o‘qish', 'icon' => 'book', 'color' => '#8955F6', 'frequency' => 'daily', 'target' => 1, 'start_date' => $start,
    'reminder_enabled' => true, 'reminder_time' => '08:30', 'reminder_weekdays' => [1, 2, 3, 4, 5, 6, 7]];
check('create habit', $a->call('PUT', '/habits/' . uuid(1), $habit)[0] === 204);
check('replay is harmless', $a->call('PUT', '/habits/' . uuid(1), $habit)[0] === 204);
check('empty title', $a->call('PUT', '/habits/' . uuid(2), ['title' => ' '] + $habit)[0] === 422);
check('bad weekdays', $a->call('PUT', '/habits/' . uuid(2), ['weekdays' => [9]] + $habit)[0] === 422);
check('bad date', $a->call('PUT', '/habits/' . uuid(2), ['start_date' => '2026-02-31'] + $habit)[0] === 422);
check('second habit', $a->call('PUT', '/habits/' . uuid(2), ['title' => 'Sport', 'position' => 1] + $habit)[0] === 204);
check('reorder', $a->call('PUT', '/habits/order', ['ids' => [uuid(2), uuid(1)]])[0] === 204);
check('order kept', array_column($a->call('GET', '/habits')[1]['habits'], 'id') === [uuid(2), uuid(1)]);
check('complete', $a->call('PUT', '/habits/' . uuid(1) . "/completions/$today", ['count' => 1, 'target' => 1])[0] === 204);
check('future refused', $a->call('PUT', '/habits/' . uuid(1) . '/completions/2199-01-01', ['count' => 1])[0] === 422);
$s = $a->call('GET', '/sync')[1];
check('sync', $s['completions'] === [[uuid(1), $today, 1, 1]] && count($s['habits']) === 2 && $s['habits'][1]['reminder_time'] === '08:30', $s);

// isolation
check('b cannot edit', $b->call('PUT', '/habits/' . uuid(1), $habit)[0] === 404);
check('b cannot complete', $b->call('PUT', '/habits/' . uuid(1) . "/completions/$today", ['count' => 0])[0] === 404);
$b->call('DELETE', '/habits/' . uuid(1));
$b->call('PUT', '/habits/order', ['ids' => [uuid(1), uuid(2)]]);
check('b changed nothing', $a->call('GET', '/sync')[1]['habits'] === $s['habits']);
check('undo', $a->call('PUT', '/habits/' . uuid(1) . "/completions/$today", ['count' => 0])[0] === 204 && $a->call('GET', '/sync')[1]['completions'] === []);

// goals
$goal = ['title' => 'Ingliz tili B2', 'category' => 'education', 'start_date' => $start, 'deadline' => '2027-01-01', 'progress' => 40, 'status' => 'active'];
check('goal', $a->call('PUT', '/goals/' . uuid(10), $goal)[0] === 204);
check('deadline before start', $a->call('PUT', '/goals/' . uuid(11), ['deadline' => '2025-01-01'] + $goal)[0] === 422);
$a->call('PUT', '/goal-tasks/' . uuid(20), ['goal_id' => uuid(10), 'title' => 'Bir', 'is_completed' => true]);
$a->call('PUT', '/goal-tasks/' . uuid(21), ['goal_id' => uuid(10), 'title' => 'Ikki', 'position' => 1]);
$g = $a->call('GET', '/goals')[1]['goals'][0];
check('progress from tasks', $g['progress'] === 50 && $g['status'] === 'active', $g);
$a->call('PUT', '/goal-tasks/' . uuid(21), ['goal_id' => uuid(10), 'title' => 'Ikki', 'is_completed' => true, 'position' => 1]);
$g = $a->call('GET', '/goals')[1]['goals'][0];
check('auto completed', $g['progress'] === 100 && $g['status'] === 'completed', $g);
check('b cannot touch tasks', $b->call('PUT', '/goal-tasks/' . uuid(20), ['goal_id' => uuid(10), 'title' => 'x'])[0] === 404);
$b->call('DELETE', '/goal-tasks/' . uuid(20));
check('tasks intact', count($a->call('GET', '/goals')[1]['goals'][0]['tasks']) === 2);

// backup
$a->call('PUT', '/habits/' . uuid(1) . "/completions/$today", ['count' => 3, 'target' => 8]);
$backup = $a->call('GET', '/backup')[1];
check('import bad file', $b->call('POST', '/backup', ['x' => 1])[0] === 422);
[$code, $r] = $b->call('POST', '/backup', $backup);
check('import into other account', $code === 200 && count($r['habits']) === 2 && $r['completions'][0][2] === 3 && $r['goals'][0]['progress'] === 100, $r);
check('ids remapped', $r['habits'][0]['id'] !== uuid(2) && $r['completions'][0][0] === $r['habits'][1]['id']);
$broken = $backup;
$broken['goals'][0]['title'] = '';
check('broken import rolls back', $b->call('POST', '/backup', $broken)[0] === 422 && count($b->call('GET', '/habits')[1]['habits']) === 2);
check('reset', $b->call('DELETE', '/data')[0] === 204 && $b->call('GET', '/sync')[1]['habits'] === []);
check('reset only own', count($a->call('GET', '/habits')[1]['habits']) === 2);

// push
$ua = WebPush::newKey();
$uaPub = WebPush::rawPublic($ua);
$uaAuth = random_bytes(16);
$keys = ['p256dh' => WebPush::b64encode($uaPub), 'auth' => WebPush::b64encode($uaAuth)];
check('ssrf refused', $a->call('POST', '/push/subscriptions', ['endpoint' => 'https://169.254.169.254/x', 'keys' => $keys])[0] === 422);
check('lookalike refused', $a->call('POST', '/push/subscriptions', ['endpoint' => 'https://evilpush.apple.com.x.uz/x', 'keys' => $keys])[0] === 422);
check('apple accepted', $a->call('POST', '/push/subscriptions', ['endpoint' => 'https://web.push.apple.com/abc', 'keys' => $keys])[0] === 204);
$a->call('DELETE', '/push/subscriptions', ['endpoint' => 'https://web.push.apple.com/abc']);
foreach (['ok/1', 'gone/1'] as $e) {
    $a->call('POST', '/push/subscriptions', ['endpoint' => "http://127.0.0.1:8792/$e", 'keys' => $keys]);
}
check('test push', $a->call('POST', '/push/test')[1] === ['sent' => 1]);
check('gone removed', (int) DB::run('SELECT COUNT(*) FROM push_subscriptions')->fetchColumn() === 1);

$decrypt = static function (array $m) use ($ua, $uaPub, $uaAuth): ?array {
    $raw = base64_decode($m['body']);
    $salt = substr($raw, 0, 16);
    $as = substr($raw, 21, 65);
    $pem = "-----BEGIN PUBLIC KEY-----\n" . base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $as) . "\n-----END PUBLIC KEY-----";
    $ikm = hash_hkdf('sha256', openssl_pkey_derive($pem, $ua), 32, "WebPush: info\0$uaPub$as", $uaAuth);
    $text = openssl_decrypt(substr($raw, 86, -16), 'aes-128-gcm', hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt), OPENSSL_RAW_DATA, hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt), substr($raw, -16));
    return $text === false ? null : json_decode(rtrim($text, "\x02"), true);
};
$messages = static fn (): array => array_map(static fn ($l) => json_decode($l, true), file($log, FILE_IGNORE_NEW_LINES));
check('payload decrypts', ($decrypt($messages()[0])['title'] ?? '') === 'HABIT');

$a->call('PUT', '/notifications/settings', ['enabled' => true, 'morning_time' => '08:00', 'evening_time' => '21:00']);
$scheduler = new Scheduler(new Notifier(WebPush::fromEnv()));
$run = static function (string $local) use ($scheduler, $log, $messages, $decrypt, $at): array {
    file_put_contents($log, '');
    $scheduler->run($at($local)->setTimezone(new DateTimeZone('UTC')));
    return array_map(static fn ($m) => $decrypt($m)['title'], $messages());
};
check('nothing at 07:59', $run('2026-12-24 07:59:00') === []);
check('morning', $run('2026-12-24 08:00:20') === ['Xayrli tong! ☀️']);
check('no duplicates', $run('2026-12-24 08:01:00') === []);
$a->call('PUT', '/habits/' . uuid(1) . '/completions/2026-12-24', ['count' => 1, 'target' => 1]);
DB::run("INSERT IGNORE INTO habit_completions (user_id, habit_id, completion_date) SELECT user_id, id, '2026-12-24' FROM habits WHERE id = ?", [uuid(1)]);
check('done habit is not nagged', $run('2026-12-24 08:30:00') === ['Sport vaqti! 📚'], $run('2026-12-24 08:30:00'));
DB::run("UPDATE push_subscriptions SET endpoint = 'http://127.0.0.1:8792/down/1'");
check('service down', $run('2026-12-24 21:00:00') === []);
DB::run("UPDATE push_subscriptions SET endpoint = 'http://127.0.0.1:8792/ok/1'");
check('retried later', $run('2026-12-24 21:03:00') === ['Kun yakunlanmoqda 🌙']);
$a->call('PUT', '/notifications/settings', ['enabled' => false]);
check('disabled', $run('2026-12-25 08:00:00') === []);

// HTTP cron
$cron = static function (string $token): int {
    $c = curl_init('http://127.0.0.1:8791/api/cron');
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ["Authorization: Bearer $token"]]);
    curl_exec($c);
    return curl_getinfo($c, CURLINFO_RESPONSE_CODE);
};
check('cron needs secret', $cron('xato') === 404 && $cron('') === 404);
check('cron runs', $cron('maxfiy') === 200);

// throttling
$t = new Client();
for ($i = 0; $i < 10; $i++) {
    $t->call('POST', '/auth/login', ['email' => 'b@x.uz', 'password' => 'xato']);
}
check('throttled', $t->call('POST', '/auth/login', ['email' => 'b@x.uz', 'password' => 'parol12345'])[0] === 429);
check('logout', $a->call('POST', '/auth/logout')[0] === 204 && $a->call('GET', '/sync')[0] === 401);

echo "$passed passed, $failed failed\n";
exit($failed ? 1 : 0);
