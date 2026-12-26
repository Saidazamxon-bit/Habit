<?php
declare(strict_types=1);

final class Bot
{
    public static function handle(array $u): void
    {
        // Telegram bir xabarni qayta yuborsa, ikkinchi marta bajarilmaydi
        if (isset($u['update_id']) && !DB::insert('seen_updates', ['id' => $u['update_id'], 'at' => time()], true)) return;

        if ($q = $u['pre_checkout_query'] ?? null) { Client::preCheckout($q); return; }
        $cb = $u['callback_query'] ?? null;
        $m = $cb ? ($cb['message'] ?? null) : ($u['message'] ?? null);
        if (!$m || ($m['chat']['type'] ?? '') !== 'private') { if ($cb) Tg::answer($cb['id']); return; }
        $from = $cb['from'] ?? $m['from'];
        $uid = (int)$from['id']; $text = trim((string)($m['text'] ?? ''));

        if (!$cb && isset($m['successful_payment'])) { Client::starsPaid($uid, $m['successful_payment']); return; }

        $user = self::touch($from, $cb ? '' : $text);
        if (!$cb && preg_match('~^/start admin_([0-9a-f]{32})$~', $text, $x) && ($code = DB::get('admin_code')) !== '' && hash_equals($code, $x[1])
            && DB::run("UPDATE settings SET v='' WHERE k='admin_code' AND v=?", [$code])) { // havola bir martalik
            DB::set('admins', implode(',', array_filter([DB::get('admins'), $uid])));
            Tg::send($uid, "✅ Siz endi adminsiz!\n\nPastdagi «⚙️ Admin panel» tugmasini bosing.", Client::menu($uid));
            return;
        }
        if ($user['banned'] && !is_admin($uid)) { if ($cb) Tg::answer($cb['id'], '⛔️ Siz bloklangansiz', true); else Tg::send($uid, '⛔️ Siz bloklangansiz.'); return; }

        if (is_admin($uid)) {
            if ($cb && str_starts_with($cb['data'] ?? '', 'a:')) { Admin::callback($user, $cb); return; }
            if (!$cb && Admin::message($user, $m)) return;
        } elseif (DB::get('active') !== '1') {
            if ($cb) Tg::answer($cb['id'], "🛠 Bot vaqtincha to'xtatilgan", true); else Tg::send($uid, "🛠 Bot vaqtincha to'xtatilgan. Birozdan keyin qayting.");
            return;
        }
        if (!is_admin($uid) && !Client::subscribed($user, ($cb['data'] ?? '') === 'sub')) {
            if ($cb) Tg::answer($cb['id'], "❗️ Avval kanallarga obuna bo'ling", true);
            if (!$cb || $cb['data'] !== 'sub') Client::askSub($uid);
            return;
        }
        if (!is_admin($uid) && !Client::phone($user, $cb ? [] : $m)) { if ($cb) Tg::answer($cb['id']); return; }
        $cb ? Client::callback($user, $cb) : Client::message($user, $m);
    }

    private static function touch(array $f, string $text): array
    {
        $id = (int)$f['id'];
        $name = cut(trim(($f['first_name'] ?? '') . ' ' . ($f['last_name'] ?? '')), 200); $un = $f['username'] ?? null;
        $new = DB::insert('users', ['id' => $id, 'name' => $name, 'username' => $un, 'created_at' => time(), 'seen_at' => time()], true);
        if (!$new) DB::run('UPDATE users SET name=?, username=?, seen_at=?, blocked=0 WHERE id=?', [$name, $un, time(), $id]);
        elseif (preg_match('~^/start (\d+)$~', $text, $m) && (int)$m[1] !== $id && DB::val('SELECT id FROM users WHERE id=?', [$m[1]])) {
            DB::run('UPDATE users SET ref_by=? WHERE id=?', [$m[1], $id]);
            Tg::send((int)$m[1], "👥 Havolangiz orqali yangi do'st qo'shildi: " . e($name));
        }
        if ($un) DB::run('UPDATE users SET username=NULL WHERE LOWER(username)=? AND id<>?', [mb_strtolower($un), $id]);
        return DB::row('SELECT * FROM users WHERE id=?', [$id]);
    }

    public static function state(int $uid, string $s = '', array $d = []): void
    {
        DB::run('UPDATE users SET state=?, data=? WHERE id=?', [$s, json_encode($d, JSON_UNESCAPED_UNICODE), $uid]);
    }
    /** Boshidagi emoji olib tashlangan matn: premium tugmada emoji matndan ajraladi. */
    public static function key(string $t): string
    {
        $k = preg_replace('/^[^\p{L}\p{N}\/]+/u', '', $t);
        return $k !== '' && $k !== null ? $k : $t;
    }

    /** Cron: ommaviy xabar. Taxminan 50 soniya ishlaydi. */
    public static function broadcast(int $until): void
    {
        while (time() < $until && ($b = DB::row("SELECT * FROM broadcasts WHERE status='run' ORDER BY id LIMIT 1"))) {
            $users = DB::all('SELECT id FROM users WHERE id>? AND blocked=0 AND banned=0 ORDER BY id LIMIT 100', [$b['last_user']]);
            if (!$users) {
                DB::run("UPDATE broadcasts SET status='done' WHERE id=?", [$b['id']]);
                Tg::send((int)$b['chat_id'], "✅ Xabar yuborish tugadi\n\n📬 Yetib bordi: {$b['sent']}\n🚫 Bormadi: {$b['failed']}");
                continue;
            }
            foreach ($users as $u) {
                if (time() >= $until) return;
                $r = Tg::raw('copyMessage', ['chat_id' => (int)$u['id'], 'from_chat_id' => (int)$b['chat_id'], 'message_id' => (int)$b['message_id']]);
                if (($r['error_code'] ?? 0) === 429) { sleep(max(0, min((int)($r['parameters']['retry_after'] ?? 5), $until - time()))); return; }
                if (($r['error_code'] ?? 0) === 403) DB::run('UPDATE users SET blocked=1 WHERE id=?', [$u['id']]);
                $col = $r['ok'] ? 'sent' : 'failed';
                if (!DB::run("UPDATE broadcasts SET last_user=?, $col=$col+1 WHERE id=? AND status='run'", [$u['id'], $b['id']])) break;
                usleep(45000);
            }
        }
    }
}
