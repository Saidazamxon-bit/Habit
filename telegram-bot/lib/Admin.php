<?php
declare(strict_types=1);

final class Admin
{
    private const FULFIL = ['manual' => "✋ Qo'lda", 'stock' => '🔑 Kalit/kod ombori', 'api' => '🔌 API (avtomatik)', 'premium' => '💎 Premium (bot Stars balansidan)', 'gift' => "🎁 Sovg'a (bot Stars balansidan)"];
    private const TARGET = ['none' => "So'ralmaydi", 'username' => '@username', 'user' => 'Bot foydalanuvchisi', 'link' => 'Havola', 'text' => 'Erkin matn'];
    /** jadval => [ustun => [nomi, turi]] — faqat shu ustunlar tahrirlanadi */
    private const FIELDS = [
        'categories' => ['title' => ['Nomi', 'str'], 'sort' => ['Tartibi', 'int']],
        'services' => ['title' => ['Nomi', 'str'], 'price' => ["Narxi (so'm)", 'int'], 'descr' => ['Tavsifi', 'html'], 'min_qty' => ['Eng kam soni', 'int'], 'max_qty' => ["Eng ko'p soni", 'int'], 'ref' => ['Xizmat ID', 'str'], 'sort' => ['Tartibi', 'int']],
        'methods' => ['title' => ['Nomi', 'str'], 'details' => ["To'lov ma'lumoti", 'html']],
        'providers' => ['title' => ['Nomi', 'str'], 'api_key' => ['API kalit', 'str'], 'config' => ['Sozlama (JSON)', 'json']],
        'settings' => ['text_partner' => ['Hamkorlik matni', 'html'], 'shop_name' => ["Do'kon nomi", 'str'], 'text_start' => ['Start matni', 'html'], 'text_help' => ['Yordam matni', 'html'], 'text_rules' => ['Qoidalar', 'html'], 'support' => ["Yordam @username", 'str'],
            'min_topup' => ["Eng kam to'ldirish", 'int'], 'stars_rate' => ["1 Stars necha so'm (0 = o'chiq)", 'int'], 'ref_percent' => ['Referal foizi', 'pct']],
    ];

    private static function b(string $t, string $d, string $s = ''): array { return Tg::btn($t, "a:$d", $s); }

    public static function home(int $uid, ?int $mid = null): void
    {
        Bot::state($uid);
        $pay = DB::val("SELECT COUNT(*) FROM payments WHERE status='pending' AND stars=0"); $ord = DB::val("SELECT COUNT(*) FROM orders WHERE status IN ('new','review')");
        Tg::edit($uid, $mid, '⚙️ <b>Admin panel</b>', Tg::inline([
            [self::b('📊 Statistika', 'stat'), self::b('👥 Foydalanuvchilar', 'users')],
            [self::b("📥 To'lovlar ($pay)", 'pays'), self::b("📦 Buyurtmalar ($ord)", 'ords')],
            [self::b('🗂 Xizmatlar', 'cats'), self::b('🔌 API ulash', 'provs')],
            [self::b("💳 To'lov turlari", 'methods'), self::b('🎟 Promokodlar', 'promos')],
            [self::b('📢 Majburiy kanallar', 'chans'), self::b('✉️ Xabar yuborish', 'cast')],
            [self::b('💎 Premium emoji: ' . (Emoji::on() ? 'yoqilgan' : "o'chiq"), 'emoji')],
            [self::b('⚙️ Sozlamalar', 'set'), DB::get('active') === '1' ? self::b("🟢 Bot ishlayapti", 'power') : self::b("🔴 Bot to'xtatilgan", 'power')],
        ]));
    }

    /** true — xabar admin panelga tegishli edi. */
    public static function message(array $u, array $m): bool
    {
        $uid = (int)$u['id']; $text = trim((string)($m['text'] ?? '')); $st = $u['state'];
        if (Bot::key($text) === 'Admin panel' || $text === '/admin') { self::home($uid); return true; }
        if (!str_starts_with($st, 'a:')) return false;
        if (str_starts_with($text, '/')) { Bot::state($uid); return false; }
        $d = json_decode((string)$u['data'], true) ?: [];
        $say = fn(string $t, string $to = 'home') => Tg::send($uid, $t, Tg::inline([[self::b('⬅️ Orqaga', $to)]]));
        switch ($st) {
            case 'a:edit': self::saveField($uid, $d, $m, $say); return true;
            case 'a:newcat': $id = DB::insert('categories', ['title' => cut($text, 100)]); Bot::state($uid); self::cat($uid, null, $id); return true;
            case 'a:newsrv': $id = DB::insert('services', ['category_id' => $d['c'], 'title' => cut($text, 100)]); Bot::state($uid); self::srv($uid, null, $id); return true;
            case 'a:pf': self::saveApi($uid, $d, $text); return true;
            case 'a:newmethod': $id = DB::insert('methods', ['title' => cut($text, 100), 'details' => '', 'active' => 0]); Bot::state($uid); self::method($uid, null, $id); return true;
            case 'a:newprov':
                if (!isset($d['title'])) { Bot::state($uid, 'a:newprov', ['title' => cut($text, 100)]); Tg::send($uid, "🔗 Buyurtma beriladigan API manzilini yuboring:\n<code>https://sayt.uz/api/order</code>"); return true; }
                $c = Provider::template($text);
                if ($e = Provider::validate($c)) { Tg::send($uid, '❗️ ' . e($e)); return true; }
                $id = DB::insert('providers', ['title' => $d['title'], 'api_key' => '', 'config' => json_encode($c)]);
                Bot::state($uid); self::prov($uid, null, $id); return true;
            case 'a:stock':
                $n = 0;
                foreach (preg_split('/\R/u', $text) as $l) if (($l = trim($l)) !== '') { DB::insert('stock', ['service_id' => $d['s'], 'content' => $l]); $n++; }
                Bot::state($uid); $say("✅ $n ta qo'shildi. Jami: " . Shop::stockLeft((int)$d['s']) . ' ta', "srv:{$d['s']}"); return true;
            case 'a:promo':
                if (!preg_match('/^(\w{3,32})\s+(\d{1,8})\s+(\d{1,6})$/u', $text, $x)) { Tg::send($uid, "❗️ Shunday yozing: <code>YANGI2027 500 50</code>"); return true; }
                $ok = DB::insert('promos', ['code' => mb_strtoupper($x[1]), 'amount' => (int)$x[2], 'max_uses' => (int)$x[3]], true);
                Bot::state($uid); $say($ok ? "✅ Promokod qo'shildi" : '❗️ Bu kod bor', 'promos'); return true;
            case 'a:chan': self::addChannel($uid, $m, $text, $say); return true;
            case 'a:cast': Bot::state($uid, 'a:castok', ['id' => $m['message_id']]);
                $n = DB::val('SELECT COUNT(*) FROM users WHERE blocked=0 AND banned=0');
                Tg::send($uid, "✉️ Yuqoridagi xabar <b>$n</b> kishiga yuborilsinmi?", Tg::inline([[self::b('✅ Yuborish', 'castgo', 'success'), self::b('❌ Bekor', 'home', 'danger')]])); return true;
            case 'a:find': $id = $text !== '' ? Shop::findUser($text, 0) : null;
                if (!$id) { $say('❗️ Topilmadi', 'users'); return true; }
                Bot::state($uid); self::user($uid, null, $id); return true;
            case 'a:bal': $n = parse_int($text);
                if (!$n) { Tg::send($uid, '❗️ Son yuboring: 5000 yoki -5000'); return true; }
                $ok = DB::run('UPDATE users SET balance=balance+? WHERE id=? AND balance+?>=0', [$n, $d['u'], $n]); Bot::state($uid);
                if ($ok) Tg::send((int)$d['u'], $n > 0 ? '💰 Admin balansingizga ' . money($n) . " qo'shdi." : '💰 Balansingizdan ' . money(-$n) . ' ayirildi.');
                else Tg::send($uid, '❗️ Balans manfiy bo\'lib qoladi, bajarilmadi.');
                self::user($uid, null, (int)$d['u']); return true;
            case 'a:write': $r = Tg::raw('copyMessage', ['chat_id' => (int)$d['u'], 'from_chat_id' => $uid, 'message_id' => $m['message_id']]); Bot::state($uid); $say($r['ok'] ? '✅ Yuborildi' : '❌ Yuborilmadi: ' . e($r['description'] ?? ''), "user:{$d['u']}"); return true;
            case 'a:finish': Bot::state($uid); $say(Shop::done((int)$d['o'], $text === '-' ? '' : $text) ? '✅ Bajarildi' : '❗️ Buyurtma allaqachon yopilgan', 'ords'); return true;
            case 'a:emoji':
                if (preg_match('~t\.me/addemoji/(\w+)~', $text, $x)) {
                    $p = array_filter(explode(',', DB::get('packs'))); DB::set('packs', implode(',', array_unique([$x[1], ...$p]))); $n = Emoji::load();
                    $say("✅ To'plam qo'shildi. Jami emoji: $n", 'emoji');
                } else { $n = Emoji::learn($m); $say($n ? "✅ $n ta emoji eslab qolindi" : "❗️ Premium emoji yoki t.me/addemoji/... havola yuboring", 'emoji'); }
                Bot::state($uid); return true;
        }
        Bot::state($uid);
        return false;
    }

    private static function saveField(int $uid, array $d, array $m, callable $say): void
    {
        [$t, $id, $f] = [$d['t'], $d['id'], $d['f']]; $type = self::FIELDS[$t][$f][1]; $raw = trim((string)($m['text'] ?? ''));
        $v = $type === 'html' ? Tg::html($m) : $raw;
        if ($raw === '') { Tg::send($uid, '❗️ Matn yuboring.'); return; }
        if ($type === 'int' || $type === 'pct') { $v = parse_int($raw); if ($v === null || $v < 0 || $v > 1000000000 || ($type === 'pct' && $v > 50)) { Tg::send($uid, $type === 'pct' ? '❗️ 0 dan 50 gacha son yuboring.' : '❗️ Musbat son yuboring.'); return; } }
        if ($type === 'str') $v = cut($raw, 250);
        if ($type === 'json') { $j = json_decode($raw, true); if ($e = Provider::validate($j)) { Tg::send($uid, '❗️ ' . e($e)); return; } $v = json_encode($j, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
        if ($t === 'settings') DB::set($f, (string)$v); else DB::run("UPDATE $t SET $f=? WHERE id=?", [$v, $id]);
        Bot::state($uid);
        if ($f === 'api_key') Tg::raw('deleteMessage', ['chat_id' => $uid, 'message_id' => $m['message_id']]);
        $say('✅ Saqlandi', ['categories' => "cat:$id", 'services' => "srv:$id", 'methods' => "method:$id", 'providers' => "prov:$id", 'settings' => 'set'][$t]);
    }

    private static function addChannel(int $uid, array $m, string $text, callable $say): void
    {
        $chat = $m['forward_origin']['chat']['id'] ?? $m['forward_from_chat']['id'] ?? null;
        if (!$chat) $chat = preg_match('~^(?:https://t\.me/|@)?([A-Za-z]\w{3,31})$~', $text, $x) ? '@' . $x[1] : (preg_match('/^-100\d+$/', $text) ? $text : null);
        if (!$chat) { Tg::send($uid, "❗️ @kanal yuboring yoki kanaldan xabar forward qiling."); return; }
        $r = Tg::raw('getChat', ['chat_id' => $chat]);
        $me = Tg::raw('getMe')['result']['id'] ?? 0;
        $ad = $r['ok'] ? Tg::raw('getChatMember', ['chat_id' => $chat, 'user_id' => $me]) : $r;
        if (!$r['ok'] || ($ad['result']['status'] ?? '') !== 'administrator') { Tg::send($uid, "❗️ Avval botni shu kanalga <b>admin</b> qiling, keyin qayta yuboring."); return; }
        $c = $r['result']; $url = isset($c['username']) ? "https://t.me/{$c['username']}" : ($c['invite_link'] ?? Tg::raw('exportChatInviteLink', ['chat_id' => $chat])['result'] ?? '');
        if ($url === '') { Tg::send($uid, "❗️ Botga taklif havolasi yaratish huquqini bering."); return; }
        DB::insert('channels', ['chat_id' => (string)$c['id'], 'title' => cut($c['title'], 60), 'url' => $url]);
        DB::run('UPDATE users SET sub_at=0'); Bot::state($uid); $say("✅ Kanal qo'shildi", 'chans');
    }

    public static function callback(array $u, array $cb): void
    {
        $uid = (int)$u['id']; $mid = (int)$cb['message']['message_id']; $a = array_slice(explode(':', $cb['data']), 1); $id = (int)($a[1] ?? 0);
        $toast = ''; $show = fn(string $t, array $k, string $back = 'home') => Tg::edit($uid, $mid, $t, Tg::inline([...$k, [self::b('⬅️ Orqaga', $back)]]));
        $ask = function (string $st, string $t, array $d = [], string $back = 'home') use ($uid, $show) { Bot::state($uid, "a:$st", $d); $show($t, [], $back); };
        if (!str_starts_with($a[0], 'castgo') && str_starts_with($u['state'], 'a:')) Bot::state($uid);
        switch ($a[0]) {
            case 'home': self::home($uid, $mid); break;
            case 'stat': $show(self::stats(), []); break;
            case 'power': DB::set('active', DB::get('active') === '1' ? '0' : '1'); self::home($uid, $mid); break;

            case 'users': $show("👥 Jami: <b>" . DB::val('SELECT COUNT(*) FROM users') . "</b>\n\nID yoki @username bo'yicha qidiring.", [[self::b('🔎 Qidirish', 'find')]]); break;
            case 'find': $ask('find', '🔎 ID yoki @username yuboring:', [], 'users'); break;
            case 'user': self::user($uid, $mid, $id); break;
            case 'bal': $ask('bal', "💰 Summani yuboring. Ayirish uchun minus bilan: <code>-5000</code>", ['u' => $id], "user:$id"); break;
            case 'write': $ask('write', '✉️ Xabarni yuboring:', ['u' => $id], "user:$id"); break;
            case 'ban': DB::run('UPDATE users SET banned=1-banned WHERE id=?', [$id]); self::user($uid, $mid, $id); break;

            case 'pays':
                $k = array_map(fn($p) => [self::b("№{$p['id']} · " . money($p['amount']) . " · {$p['method']}", "pay:{$p['id']}")], DB::all("SELECT * FROM payments WHERE status='pending' AND stars=0 ORDER BY id LIMIT 30"));
                $show($k ? "📥 Kutilayotgan to'lovlar:" : "📥 Kutilayotgan to'lov yo'q.", $k); break;
            case 'pay': [$t, $k] = self::payCard($id); Tg::edit($uid, $mid, $t, $k); break;
            case 'payok': $toast = Shop::pay($id) ? '✅ Tasdiqlandi' : 'Bu to\'lov allaqachon ko\'rilgan'; [$t, $k] = self::payCard($id); Tg::edit($uid, $mid, $t, $k); break;
            case 'payno':
                if (DB::run("UPDATE payments SET status='rejected' WHERE id=? AND status='pending'", [$id])) Tg::send((int)DB::val('SELECT user_id FROM payments WHERE id=?', [$id]), "❌ №$id to'lovingiz tasdiqlanmadi. Savol bo'lsa, yordamga yozing."); else $toast = 'Allaqachon ko\'rilgan';
                [$t, $k] = self::payCard($id); Tg::edit($uid, $mid, $t, $k); break;

            case 'ords':
                $k = array_map(fn($o) => [self::b(mb_substr(Shop::STATUS[$o['status']], 0, 1) . " №{$o['id']} · " . cut($o['title'], 25) . ' · ' . money($o['price']), "ord:{$o['id']}")], DB::all("SELECT * FROM orders ORDER BY CASE WHEN status IN ('new','review') THEN 0 ELSE 1 END, id DESC LIMIT 25"));
                $show($k ? '📦 Buyurtmalar (ochiqlari tepada):' : "📦 Buyurtma yo'q.", $k); break;
            case 'ord': [$t, $k] = self::orderCard($id); Tg::edit($uid, $mid, $t, $k); break;
            case 'done': $ask('finish', "✍️ Mijozga yuboriladigan natijani yozing (kod, havola...). Kerak bo'lmasa <code>-</code> yuboring.", ['o' => $id], "ord:$id"); break;
            case 'cancel': $toast = Shop::cancel($id) ? 'Bekor qilindi, pul qaytarildi' : 'Buyurtma allaqachon yopilgan'; [$t, $k] = self::orderCard($id); Tg::edit($uid, $mid, $t, $k); break;

            case 'cats': $show("🗂 <b>Bo'limlar</b>", [...array_map(fn($c) => [self::b(($c['active'] ? '🟢 ' : '⚪️ ') . $c['title'], "cat:{$c['id']}")], DB::all('SELECT * FROM categories ORDER BY sort,id')), [self::b("➕ Bo'lim qo'shish", 'newcat')]]); break;
            case 'newcat': $ask('newcat', "✍️ Bo'lim nomini yuboring (emoji bilan):", [], 'cats'); break;
            case 'cat': self::cat($uid, $mid, $id); break;
            case 'newsrv': $ask('newsrv', '✍️ Xizmat nomini yuboring:', ['c' => $id], "cat:$id"); break;
            case 'srv': self::srv($uid, $mid, $id); break;
            case 'qty': DB::run('UPDATE services SET qty=1-qty WHERE id=?', [$id]); self::srv($uid, $mid, $id); break;
            case 'ful': $show('⚙️ Buyurtma qanday bajariladi?', array_map(fn($k) => [self::b(self::FULFIL[$k], "setful:$id:$k")], array_keys(self::FULFIL)), "srv:$id"); break;
            case 'setful':
                if (!isset(self::FULFIL[$a[2] ?? ''])) break;
                DB::run('UPDATE services SET fulfil=? WHERE id=?', [$a[2], $id]);
                if (in_array($a[2], ['premium', 'gift'], true)) DB::run("UPDATE services SET target='user', qty=0 WHERE id=?", [$id]);
                self::srv($uid, $mid, $id); break;
            case 'tar': $show("👤 Mijozdan nima so'raladi?", array_map(fn($k) => [self::b(self::TARGET[$k], "settar:$id:$k")], array_keys(self::TARGET)), "srv:$id"); break;
            case 'settar': if (isset(self::TARGET[$a[2] ?? ''])) DB::run('UPDATE services SET target=? WHERE id=?', [$a[2], $id]); self::srv($uid, $mid, $id); break;
            case 'sprov': $show('🔌 Qaysi API?', array_map(fn($p) => [self::b($p['title'], "setprov:$id:{$p['id']}")], DB::all('SELECT * FROM providers')), "srv:$id"); break;
            case 'setprov': DB::run('UPDATE services SET provider_id=? WHERE id=?', [(int)$a[2], $id]); self::srv($uid, $mid, $id); break;
            case 'gifts':
                $r = Tg::raw('getAvailableGifts'); $k = [];
                foreach (array_slice($r['result']['gifts'] ?? [], 0, 60) as $g) $k[] = self::b(($g['sticker']['emoji'] ?? '🎁') . " {$g['star_count']}⭐️", "setgift:$id:{$g['id']}");
                $show($k ? "🎁 Sovg'ani tanlang:" : "❗️ Sovg'alar ro'yxati olinmadi.", array_chunk($k, 3), "srv:$id"); break;
            case 'setgift': DB::run('UPDATE services SET ref=? WHERE id=?', [$a[2], $id]); self::srv($uid, $mid, $id); break;
            case 'stock': $ask('stock', "🔑 Kodlarni yuboring, har qatorga bittadan. Har bir xaridorga bittasi avtomatik beriladi.\n\nHozir: <b>" . Shop::stockLeft($id) . ' ta</b>', ['s' => $id], "srv:$id"); break;

            case 'provs': $show("🔌 <b>API ulash</b>\n\nTa'minotchi API'sini qo'shing, keyin xizmatda «API (avtomatik)»ni tanlang.", [...array_map(fn($p) => [self::b($p['title'], "prov:{$p['id']}")], DB::all('SELECT * FROM providers')), [self::b("➕ API qo'shish", 'newprov')]]); break;
            case 'newprov': $ask('newprov', "✍️ API nomini yuboring:", [], 'provs'); break;
            case 'prov': self::prov($uid, $mid, $id); break;
            case 'ptest': $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); if ($p) $show(e(Provider::balance($p)), [], "prov:$id"); break;

            case 'psec': self::apiSection($uid, $mid, $id, $a[2] ?? ''); break;
            case 'pf':
                [$sec, $f] = explode('.', $a[2] ?? '') + ['', '']; $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]);
                if (!$p || !isset(self::API[$sec][1][$f])) break;
                $c = json_decode($p['config'], true); $kind = self::API[$sec][1][$f][1];
                if (isset(self::CYCLE[$f])) {
                    $o = self::CYCLE[$f]; $cur = $c[$sec][$f] ?? $o[0]; $c[$sec][$f] = $o[((int)array_search($cur, $o, true) + 1) % count($o)];
                    self::saveCfg($id, $c); self::apiSection($uid, $mid, $id, $sec); break;
                }
                $cur = $sec === 'main' ? ($c[$f] ?? '') : ($c[$sec][$f] ?? '');
                $txt = is_array($cur) ? ($kind === 'list' ? implode(', ', $cur) : implode("\n", array_map(fn($k, $v) => "$k = " . (is_scalar($v) ? $v : json_encode($v, JSON_UNESCAPED_UNICODE)), array_keys($cur), $cur))) : (string)$cur;
                $hint = ['map' => "Har qatorga bittadan: <code>nom = qiymat</code>", 'list' => 'Vergul bilan ajrating', 'path' => "Javobdagi yo'l, masalan <code>data.id</code>", 'url' => "https:// bilan boshlansin", 'num' => 'Son yuboring', 'str' => ''][$kind];
                $ask('pf', '✍️ <b>' . e(self::API[$sec][1][$f][0]) . "</b>\n\nHozir:\n" . ($txt === '' ? '—' : '<code>' . e($txt) . '</code>') . "\n\n$hint\nBo'shatish uchun <code>-</code> yuboring.\n\nO'zgaruvchilar: <code>" . self::VARS . '</code>', ['p' => $id, 's' => $sec, 'f' => $f], "psec:$id:$sec"); break;
            case 'pauth': $show("🔑 API kalit qanday yuboriladi?\n\nTanlov barcha so'rovlarga qo'llanadi.", [[self::b('Authorization: Bearer', "psetauth:$id:bearer")], [self::b('X-API-Key sarlavhasi', "psetauth:$id:xkey")], [self::b("So'rov ichida: key", "psetauth:$id:key")], [self::b("So'rov ichida: api_key", "psetauth:$id:api_key")], [self::b("So'rov ichida: token", "psetauth:$id:token")]], "prov:$id"); break;
            case 'psetauth':
                $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); $w = $a[2] ?? '';
                if (!$p || !in_array($w, ['bearer', 'xkey', 'key', 'api_key', 'token'], true)) break;
                $c = json_decode($p['config'], true);
                foreach (['order', 'status', 'balance', 'list'] as $s) {
                    foreach (['headers', 'body'] as $x) $c[$s][$x] = array_filter($c[$s][$x] ?? [], fn($v) => !is_string($v) || !str_contains($v, '{key}'));
                    if ($w === 'bearer') $c[$s]['headers']['Authorization'] = 'Bearer {key}'; elseif ($w === 'xkey') $c[$s]['headers']['X-API-Key'] = '{key}'; else $c[$s]['body'][$w] = '{key}';
                }
                self::saveCfg($id, $c); $toast = 'Saqlandi'; self::prov($uid, $mid, $id); break;
            case 'pprobe':
                $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); $sec = $a[2] ?? '';
                if (!$p || !in_array($sec, ['balance', 'list'], true)) break;
                [$code, $j] = Provider::probe($p, $sec); $o = [];
                foreach (array_slice(Provider::paths($j), 0, 40, true) as $k => $v) $o[] = '<code>' . e($k) . '</code> = ' . e($v);
                $show("🧪 HTTP $code\n\n" . ($o ? "Javobdagi maydonlar:\n" . implode("\n", $o) : "JSON javob kelmadi. Manzil va kalitni tekshiring."), [], "psec:$id:$sec"); break;
            case 'pcat':
                $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); $pg = max(0, (int)($a[2] ?? 0)); if (!$p) break;
                $l = Provider::catalog($p);
                if (!$l) { $toast = "Katalog olinmadi. «Katalog» bo'limini sozlab, «Sinash»ni bosing"; break; }
                $l = array_values($l); $have = array_column(DB::all('SELECT ref FROM services WHERE provider_id=?', [$id]), 'ref');
                $k = []; foreach (array_slice($l, $pg * 10, 10, true) as $i => $it) $k[] = [self::b((in_array($it['id'], $have, true) ? '✅ ' : '➕ ') . cut($it['name'], 35) . ' · ' . money($it['price']), "pimp:$id:$i:" . substr(md5($it['id']), 0, 8))];
                $nav = []; if ($pg) $nav[] = self::b('⬅️', "pcat:$id:" . ($pg - 1)); if (count($l) > ($pg + 1) * 10) $nav[] = self::b('➡️', "pcat:$id:" . ($pg + 1)); if ($nav) $k[] = $nav;
                $show("📚 <b>Katalog</b>: " . count($l) . " ta xizmat\n\nQo'shish uchun ustiga bosing. Narx ustama bilan hisoblangan.", [...$k, [self::b("➕ Hammasini qo'shish", "pall:$id")]], "prov:$id"); break;
            case 'pimp': case 'pall':
                $q = $a[0] === 'pimp' ? ":{$a[2]}:{$a[3]}" : '';
                $show("🗂 Qaysi bo'limga?", array_map(fn($c) => [self::b($c['title'], "pgo:$id:{$c['id']}$q")], DB::all('SELECT * FROM categories ORDER BY sort,id')), "pcat:$id:0"); break;
            case 'pgo':
                $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); $cat = (int)($a[2] ?? 0);
                if (!$p || !DB::val('SELECT id FROM categories WHERE id=?', [$cat])) break;
                $l = Provider::catalog($p) ?? [];
                if (isset($a[4])) {
                    $l = array_values(array_filter($l, fn($i) => substr(md5($i['id']), 0, 8) === $a[4]));
                    if (!$l) { $toast = "Bu xizmat API'da topilmadi"; break; }
                    self::srv($uid, $mid, Provider::import($p, $l[0], $cat)); break;
                }
                foreach (array_slice($l, 0, 500) as $i) Provider::import($p, $i, $cat);
                $toast = min(500, count($l)) . " ta xizmat qo'shildi. Ular o'chiq turadi: tekshirib yoqing"; self::cat($uid, $mid, $cat); break;
            case 'psync': $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]); $n = $p ? Provider::sync($p) : null; $toast = $n === null ? 'Katalog olinmadi' : "Yangilandi: $n ta narx o'zgardi"; break;
            case 'aprice': DB::run('UPDATE services SET auto_price=1-auto_price WHERE id=?', [$id]); self::srv($uid, $mid, $id); break;
            case 'askphone': DB::set('ask_phone', DB::get('ask_phone') === '1' ? '0' : '1'); self::settings($uid, $mid); break;

            case 'methods': $show("💳 <b>To'lov turlari</b>\n\n⭐️ Stars avtomatik ishlaydi: Sozlamalarda kursni kiriting.\nBu yerga karta kabi qo'lda tasdiqlanadigan turlarni qo'shing.", [...array_map(fn($p) => [self::b(($p['active'] ? '🟢 ' : '⚪️ ') . $p['title'], "method:{$p['id']}")], DB::all('SELECT * FROM methods')), [self::b("➕ Qo'shish", 'newmethod')]]); break;
            case 'newmethod': $ask('newmethod', '✍️ Nomini yuboring (masalan: 💳 Uzcard):', [], 'methods'); break;
            case 'method': self::method($uid, $mid, $id); break;

            case 'promos': $show("🎟 <b>Promokodlar</b>\n\nO'chirish uchun ustiga bosing.", [...array_map(fn($p) => [self::b("🗑 {$p['code']} · " . money($p['amount']) . " · {$p['used']}/{$p['max_uses']}", "del:promos:{$p['id']}")], DB::all('SELECT * FROM promos ORDER BY id DESC LIMIT 30')), [self::b("➕ Qo'shish", 'newpromo')]]); break;
            case 'newpromo': $ask('promo', "✍️ Kod, summa va necha kishiga:\n<code>YANGI2027 500 50</code>", [], 'promos'); break;

            case 'chans': $show("📢 <b>Majburiy kanallar</b>\n\nO'chirish uchun ustiga bosing.", [...array_map(fn($c) => [self::b('🗑 ' . $c['title'], "del:channels:{$c['id']}")], DB::all('SELECT * FROM channels')), [self::b("➕ Qo'shish", 'newchan')]]); break;
            case 'newchan': $ask('chan', "📢 Botni kanalga admin qiling, keyin @kanal yuboring yoki kanaldan xabar forward qiling:", [], 'chans'); break;

            case 'cast':
                if ($b = DB::row("SELECT * FROM broadcasts WHERE status='run' ORDER BY id LIMIT 1")) $show("✉️ Yuborilmoqda...\n\n📬 {$b['sent']} · 🚫 {$b['failed']}", [[self::b("⏹ To'xtatish", "caststop:{$b['id']}", 'danger')]]);
                else $ask('cast', '✉️ Hammaga yuboriladigan xabarni yuboring (matn, rasm, video — istalgani):'); break;
            case 'castgo':
                $d = json_decode((string)$u['data'], true) ?: [];
                if ($u['state'] === 'a:castok' && DB::run("UPDATE users SET state='' WHERE id=? AND state='a:castok'", [$uid])) { DB::insert('broadcasts', ['chat_id' => $uid, 'message_id' => $d['id'], 'status' => 'run']); $show("✅ Navbatga qo'yildi. Tugagach xabar beraman.", []); }
                break;
            case 'caststop': DB::run("UPDATE broadcasts SET status='stopped' WHERE id=? AND status='run'", [$id]); self::home($uid, $mid); break;

            case 'emoji': self::emoji($uid, $mid); break;
            case 'emojitog':
                if (Emoji::on()) DB::set('premium', '0');
                else { Tg::answer($cb['id'], '⏳ Tekshirilmoqda...'); if ($err = Emoji::enable($uid)) { $show('❗️ ' . e($err), [], 'emoji'); return; } }
                self::emoji($uid, $mid); break;
            case 'emojiadd': $ask('emoji', "💎 Premium emoji yuboring (bir xabarda bir nechta bo'lishi mumkin) yoki to'plam havolasini:\n<code>https://t.me/addemoji/NOMI</code>", [], 'emoji'); break;
            case 'emojireload': $toast = 'Jami: ' . Emoji::load(); self::emoji($uid, $mid); break;

            case 'set':
                self::settings($uid, $mid); break;

            case 'ed':
                [, $t, $rid, $f] = $a + [null, '', 0, '']; $rid = (int)$rid;
                if (!isset(self::FIELDS[$t][$f])) break;
                $cur = $t === 'settings' ? DB::get($f) : (string)DB::val("SELECT $f FROM $t WHERE id=?", [$rid]);
                if ($f === 'api_key') $cur = $cur !== '' ? '••••' : '';
                if ($f === 'config') $cur = json_encode(json_decode($cur), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                $back = ['categories' => "cat:$rid", 'services' => "srv:$rid", 'methods' => "method:$rid", 'providers' => "prov:$rid", 'settings' => 'set'][$t];
                $ask('edit', '✍️ <b>' . e(self::FIELDS[$t][$f][0]) . "</b>\n\nHozir:\n" . ($cur === '' ? '—' : (self::FIELDS[$t][$f][1] === 'html' ? $cur : '<code>' . e($cur) . '</code>')) . "\n\nYangisini yuboring:", ['t' => $t, 'id' => $rid, 'f' => $f], $back); break;
            case 'tog':
                $t = $a[1]; $rid = (int)$a[2];
                if (!in_array($t, ['categories', 'services', 'methods'], true)) break;
                if ($t === 'services' && ($why = self::notReady($rid))) { $toast = $why; break; }
                DB::run("UPDATE $t SET active=1-active WHERE id=?", [$rid]);
                ['categories' => [self::class, 'cat'], 'services' => [self::class, 'srv'], 'methods' => [self::class, 'method']][$t]($uid, $mid, $rid); break;
            case 'del': $show("🗑 Rostdan o'chirilsinmi?", [[self::b("🗑 Ha, o'chirish", "delok:{$a[1]}:" . (int)$a[2], 'danger')]]); break;
            case 'delok':
                $t = $a[1]; $rid = (int)$a[2];
                if (!in_array($t, ['categories', 'services', 'methods', 'providers', 'promos', 'channels'], true)) break;
                if ($t === 'services' && DB::val("SELECT 1 FROM orders WHERE service_id=? AND status IN ('new','processing','review')", [$rid])) { $toast = 'Ochiq buyurtmalar bor, avval ularni yoping'; break; }
                if ($t === 'categories' && DB::val('SELECT 1 FROM services WHERE category_id=?', [$rid])) { $toast = "Avval ichidagi xizmatlarni o'chiring"; break; }
                if ($t === 'providers' && DB::val('SELECT 1 FROM services WHERE provider_id=?', [$rid])) { $toast = 'Bu API xizmatlarga ulangan'; break; }
                DB::run("DELETE FROM $t WHERE id=?", [$rid]); $toast = "O'chirildi"; self::home($uid, $mid);
        }
        Tg::answer($cb['id'], $toast, $toast !== '');
    }

    /** Yoqishdan oldin to'liq sozlanganini tekshiradi. */
    private static function notReady(int $id): ?string
    {
        $s = DB::row('SELECT * FROM services WHERE id=?', [$id]);
        if (!$s) return 'Topilmadi';
        if ($s['active']) return null;
        if ($s['price'] < 1) return 'Avval narxini kiriting';
        if ($s['qty'] && ($s['min_qty'] < 1 || $s['max_qty'] < $s['min_qty'])) return "Eng kam/ko'p sonni to'g'rilang";
        if ($s['fulfil'] === 'premium' && !in_array($s['ref'], ['3', '6', '12'], true)) return "Xizmat ID: 3, 6 yoki 12 (oy) bo'lishi kerak";
        if ($s['fulfil'] === 'gift' && !$s['ref']) return "Avval sovg'ani tanlang";
        if ($s['fulfil'] === 'api' && !$s['provider_id']) return 'Avval API tanlang';
        return null;
    }

    private static function card(int $uid, ?int $mid, string $t, array $k, string $back): void { $k[] = [self::b('⬅️ Orqaga', $back)]; Tg::edit($uid, $mid, $t, Tg::inline($k)); }
    private static function onoff(array $r, string $t): array { return [$r['active'] ? self::b('🟢 Yoqilgan', "tog:$t:{$r['id']}") : self::b("⚪️ O'chiq", "tog:$t:{$r['id']}"), self::b("🗑 O'chirish", "del:$t:{$r['id']}", 'danger')]; }

    public static function cat(int $uid, ?int $mid, int $id): void
    {
        if (!$c = DB::row('SELECT * FROM categories WHERE id=?', [$id])) return;
        $k = array_map(fn($s) => [self::b(($s['active'] ? '🟢 ' : '⚪️ ') . $s['title'] . ' · ' . money($s['price']), "srv:{$s['id']}")], DB::all('SELECT * FROM services WHERE category_id=? ORDER BY sort,id LIMIT 90', [$id]));
        self::card($uid, $mid, '🗂 <b>' . e($c['title']) . '</b>', [...$k, [self::b("➕ Xizmat qo'shish", "newsrv:$id")], [self::b('✏️ Nomi', "ed:categories:$id:title"), self::b('🔢 Tartibi', "ed:categories:$id:sort")], self::onoff($c, 'categories')], 'cats');
    }
    public static function srv(int $uid, ?int $mid, int $id): void
    {
        if (!$s = DB::row('SELECT * FROM services WHERE id=?', [$id])) return;
        $t = '🛍 <b>' . e($s['title']) . "</b>\n\n💵 Narxi: " . money($s['price']) . ($s['qty'] ? " / dona\n🔢 {$s['min_qty']} – {$s['max_qty']}" : '') . "\n⚙️ Bajarish: " . self::FULFIL[$s['fulfil']] . "\n👤 So'raladi: " . self::TARGET[$s['target']];
        $k = [[self::b('✏️ Nomi', "ed:services:$id:title"), self::b('💵 Narxi', "ed:services:$id:price")], [self::b('📝 Tavsifi', "ed:services:$id:descr"), self::b('🔢 Tartibi', "ed:services:$id:sort")],
            [self::b('⚙️ Bajarish usuli', "ful:$id"), self::b("👤 Nima so'raladi", "tar:$id")]];
        if (!in_array($s['fulfil'], ['premium', 'gift'], true)) $k[] = [self::b('🔢 Soni bilan sotish: ' . ($s['qty'] ? 'ha' : "yo'q"), "qty:$id")];
        if ($s['qty']) $k[] = [self::b('⬇️ Eng kam', "ed:services:$id:min_qty"), self::b("⬆️ Eng ko'p", "ed:services:$id:max_qty")];
        if ($s['fulfil'] === 'stock') { $t .= "\n🔑 Omborda: " . Shop::stockLeft($id) . ' ta'; $k[] = [self::b("🔑 Kod qo'shish", "stock:$id")]; }
        if ($s['fulfil'] === 'api') { $t .= "\n🔌 API: " . e(DB::val('SELECT title FROM providers WHERE id=?', [$s['provider_id']]) ?: 'tanlanmagan') . "\n🆔 Xizmat ID: " . e($s['ref'] ?: '—'); $k[] = [self::b('🔌 API tanlash', "sprov:$id"), self::b('🆔 Xizmat ID', "ed:services:$id:ref")]; $k[] = [self::b("🔄 Narx API'dan: " . ($s['auto_price'] ? 'ha' : "yo'q"), "aprice:$id")]; }
        if ($s['fulfil'] === 'premium') { $t .= "\n📅 Oy: " . e($s['ref'] ?: '—'); $k[] = [self::b('📅 Necha oy (3/6/12)', "ed:services:$id:ref")]; }
        if ($s['fulfil'] === 'gift') { $t .= "\n🎁 Sovg'a ID: " . e($s['ref'] ?: '—'); $k[] = [self::b("🎁 Sovg'ani tanlash", "gifts:$id")]; }
        self::card($uid, $mid, $t, [...$k, self::onoff($s, 'services')], "cat:{$s['category_id']}");
    }
    public static function method(int $uid, ?int $mid, int $id): void
    {
        if (!$m = DB::row('SELECT * FROM methods WHERE id=?', [$id])) return;
        self::card($uid, $mid, '💳 <b>' . e($m['title']) . "</b>\n\n" . ($m['details'] ?: "To'lov ma'lumoti kiritilmagan"), [[self::b('✏️ Nomi', "ed:methods:$id:title"), self::b("📝 Ma'lumoti", "ed:methods:$id:details")], self::onoff($m, 'methods')], 'methods');
    }
    private static function prov(int $uid, ?int $mid, int $id): void
    {
        if (!$p = DB::row('SELECT * FROM providers WHERE id=?', [$id])) return;
        self::card($uid, $mid, '🔌 <b>' . e($p['title']) . "</b>\n\n🔑 Kalit: " . ($p['api_key'] ? 'kiritilgan' : "yo'q") . "\n\n1️⃣ Kalit va kalit turi\n2️⃣ Buyurtma va holat: API hujjatidagi manzil va maydonlar\n3️⃣ Katalog, kurs, ustama\n4️⃣ Xizmatlarni ko'chirish",
            [[self::b('🔑 API kalit', "ed:providers:$id:api_key"), self::b('🔐 Kalit turi', "pauth:$id")], [self::b('🛒 Buyurtma', "psec:$id:order"), self::b('📊 Holat', "psec:$id:status")], [self::b('💰 Balans', "psec:$id:balance"), self::b('📚 Katalog', "psec:$id:list")],
             [self::b('💱 Kurs va ustama', "psec:$id:main")], [self::b("➕ Xizmatlarni ko'chirish", "pcat:$id:0", 'success'), self::b('🔄 Narxlarni yangilash', "psync:$id")], [self::b('💵 Balansni tekshirish', "ptest:$id")], [self::b('🧩 JSON', "ed:providers:$id:config"), self::b('✏️ Nomi', "ed:providers:$id:title")], [self::b("🗑 O'chirish", "del:providers:$id", 'danger')]], 'provs');
    }
    private const VARS = '{key} {service} {target} {quantity} {order_id} {external_id}';
    private const CYCLE = ['method' => ['POST', 'GET'], 'type' => ['json', 'form'], 'instant' => [false, true]];
    /** API bo'limlari: tugma bilan tahrirlanadigan maydonlar [nomi, turi] */
    private const API = [
        'order' => ['🛒 Buyurtma berish', ['url' => ['Manzil', 'url'], 'method' => ['Usul', 'cyc'], 'type' => ['Format', 'cyc'], 'body' => ['Maydonlar', 'map'], 'headers' => ['Sarlavhalar', 'map'], 'id_path' => ['Buyurtma raqami yo\'li', 'path'], 'ok_path' => ['Muvaffaqiyat yo\'li', 'path'], 'ok_value' => ['Muvaffaqiyat qiymati', 'str'], 'error_path' => ['Xato matni yo\'li', 'path'], 'result_path' => ['Natija (kod) yo\'li', 'path'], 'instant' => ['Darhol bajariladi', 'cyc']]],
        'status' => ['📊 Holatni tekshirish', ['url' => ['Manzil', 'url'], 'method' => ['Usul', 'cyc'], 'type' => ['Format', 'cyc'], 'body' => ['Maydonlar', 'map'], 'headers' => ['Sarlavhalar', 'map'], 'path' => ['Holat yo\'li', 'path'], 'done' => ['Bajarildi qiymatlari', 'list'], 'failed' => ['Bekor qiymatlari', 'list'], 'result_path' => ['Natija (kod) yo\'li', 'path']]],
        'balance' => ['💰 Balans', ['url' => ['Manzil', 'url'], 'method' => ['Usul', 'cyc'], 'type' => ['Format', 'cyc'], 'body' => ['Maydonlar', 'map'], 'headers' => ['Sarlavhalar', 'map'], 'path' => ['Balans yo\'li', 'path']]],
        'list' => ['📚 Xizmatlar katalogi', ['url' => ['Manzil', 'url'], 'method' => ['Usul', 'cyc'], 'type' => ['Format', 'cyc'], 'body' => ['Maydonlar', 'map'], 'headers' => ['Sarlavhalar', 'map'], 'items_path' => ['Ro\'yxat yo\'li', 'path'], 'id' => ['ID maydoni', 'path'], 'name' => ['Nom maydoni', 'path'], 'price' => ['Narx maydoni', 'path'], 'min' => ['Eng kam maydoni', 'path'], 'max' => ['Eng ko\'p maydoni', 'path']]],
        'main' => ['💱 Kurs va ustama', ['fx' => ["API'dagi 1 birlik necha so'm", 'num'], 'markup' => ['Ustama foizi', 'num']]],
    ];
    private static function saveCfg(int $id, array $c): void { DB::run('UPDATE providers SET config=? WHERE id=?', [json_encode($c, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]); }
    private static function apiSection(int $uid, ?int $mid, int $id, string $sec): void
    {
        $p = DB::row('SELECT * FROM providers WHERE id=?', [$id]);
        if (!$p || !isset(self::API[$sec])) return;
        $c = json_decode($p['config'], true); $c = $sec === 'main' ? $c : ($c[$sec] ?? []); $k = []; $t = '';
        foreach (self::API[$sec][1] as $f => [$n, $kind]) {
            $v = $c[$f] ?? ''; if ($kind === 'cyc' && $v === '') $v = self::CYCLE[$f][0];
            $v = is_bool($v) ? ($v ? 'ha' : "yo'q") : (is_array($v) ? implode(', ', $kind === 'list' ? $v : array_keys($v)) : (string)$v);
            $t .= "\n▫️ $n: " . ($v === '' ? '—' : '<code>' . e(cut($v, 120)) . '</code>'); $k[] = self::b(($kind === 'cyc' ? '🔁 ' : '✏️ ') . $n, "pf:$id:$sec.$f");
        }
        $k = array_chunk($k, 2);
        if (in_array($sec, ['balance', 'list'], true)) $k[] = [self::b('🧪 Sinash', "pprobe:$id:$sec", 'primary')];
        self::card($uid, $mid, '<b>' . self::API[$sec][0] . "</b>\n$t", $k, "prov:$id");
    }
    private static function saveApi(int $uid, array $d, string $text): void
    {
        ['p' => $id, 's' => $sec, 'f' => $f] = $d; $kind = self::API[$sec][1][$f][1];
        $c = json_decode((string)DB::val('SELECT config FROM providers WHERE id=?', [$id]), true);
        if (!$c || $text === '') return;
        $v = $text === '-' ? '' : $text;
        if ($kind === 'list') $v = array_values(array_filter(array_map('trim', explode(',', $v)), 'strlen'));
        if ($kind === 'num') { $v = str_replace([' ', ','], ['', '.'], $v); if (!is_numeric($v)) { Tg::send($uid, '❗️ Son yuboring.'); return; } $v = (float)$v; }
        if ($kind === 'map') {
            $o = [];
            foreach (preg_split('/\R/u', $v) as $l) {
                if (trim($l) === '') continue;
                if (!preg_match('/^\s*([\w.\[\]-]+)\s*[=:]\s*(.*)$/u', $l, $x)) { Tg::send($uid, '❗️ Bu qatorni tushunmadim: <code>' . e($l) . '</code>'); return; }
                $j = json_decode($x[2], true); $o[$x[1]] = is_array($j) || is_bool($j) ? $j : trim($x[2]);
            }
            $v = $o;
        }
        if ($sec === 'main') $c[$f] = $v; else $c[$sec][$f] = $v;
        if ($e = Provider::validate($c)) { Tg::send($uid, '❗️ ' . e($e)); return; }
        self::saveCfg((int)$id, $c); Bot::state($uid); self::apiSection($uid, null, (int)$id, $sec);
    }
    private static function settings(int $uid, int $mid): void
    {
        $k = []; foreach (self::FIELDS['settings'] as $f => [$n, $ty]) $k[] = [self::b($n . (in_array($ty, ['int', 'pct', 'str'], true) ? ': ' . cut(DB::get($f, '—') ?: '—', 20) : ''), "ed:settings:0:$f")];
        $k[] = [self::b('📲 Telefon raqam so\'rash: ' . (DB::get('ask_phone') === '1' ? 'ha' : "yo'q"), 'askphone')];
        self::card($uid, $mid, '⚙️ <b>Sozlamalar</b>', $k, 'home');
    }

    private static function user(int $uid, ?int $mid, int $id): void
    {
        if (!$u = DB::row('SELECT * FROM users WHERE id=?', [$id])) return;
        $o = DB::row("SELECT COUNT(*) n, COALESCE(SUM(price),0) s FROM orders WHERE user_id=? AND status='done'", [$id]);
        self::card($uid, $mid, '👤 <b>' . e($u['name']) . '</b>' . ($u['username'] ? ' @' . e($u['username']) : '') . "\n\n🆔 <code>$id</code>" . ($u['phone'] ? "\n📲 " . e($u['phone']) : '') . "\n💰 Balans: " . money($u['balance']) . "\n📦 Xaridlar: {$o['n']} ta, " . money($o['s']) . "\n📅 " . date('d.m.Y', (int)$u['created_at']) . ($u['banned'] ? "\n⛔️ Bloklangan" : ''),
            [[self::b('💰 Balansni o\'zgartirish', "bal:$id"), self::b('✉️ Yozish', "write:$id")], [$u['banned'] ? self::b('✅ Blokdan chiqarish', "ban:$id") : self::b('⛔️ Bloklash', "ban:$id", 'danger')]], 'users');
    }
    private static function emoji(int $uid, int $mid): void
    {
        $on = Emoji::on();
        self::card($uid, $mid, "💎 <b>Premium emoji</b>\n\nHolati: " . ($on ? '🟢 yoqilgan' : "⚪️ o'chiq, oddiy emojilar") . "\nEmoji soni: " . DB::val('SELECT COUNT(*) FROM emojis') . "\n\nYoqilsa, botdagi barcha matn va tugma emojilari o'zi premiumga aylanadi.",
            [[$on ? self::b("⚪️ O'chirish", 'emojitog', 'danger') : self::b('💎 Yoqish', 'emojitog', 'success')], [self::b("➕ O'z emojim", 'emojiadd'), self::b('🔄 Yangilash', 'emojireload')]], 'home');
    }

    /** @return array{0:string,1:array} */
    public static function payCard(int $id): array
    {
        $p = DB::row('SELECT p.*, u.name, u.username FROM payments p JOIN users u ON u.id=p.user_id WHERE p.id=?', [$id]);
        if (!$p) return ['Topilmadi', Tg::inline([[self::b('⬅️ Orqaga', 'pays')]])];
        $st = ['pending' => '🕓 Kutilmoqda', 'paid' => '✅ Tasdiqlangan', 'rejected' => '❌ Rad etilgan', 'draft' => '✍️ Chek kutilmoqda'][$p['status']];
        $k = $p['status'] === 'pending' && !$p['stars'] ? [[self::b('✅ Tasdiqlash', "payok:$id", 'success'), self::b('❌ Rad etish', "payno:$id", 'danger')]] : [];
        $k[] = [self::b('👤 Mijoz', "user:{$p['user_id']}"), self::b('⬅️ Orqaga', 'pays')];
        return ["📥 <b>To'lov №$id</b>\n\n👤 " . e($p['name']) . ($p['username'] ? ' @' . e($p['username']) : '') . " (<code>{$p['user_id']}</code>)\n💳 " . e($p['method']) . "\n💵 <b>" . money($p['amount']) . "</b>\n📊 $st", Tg::inline($k)];
    }
    public static function orderCard(int $id): array
    {
        $o = DB::row('SELECT o.*, u.name, u.username FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?', [$id]);
        if (!$o) return ['Topilmadi', Tg::inline([[self::b('⬅️ Orqaga', 'ords')]])];
        $k = in_array($o['status'], ['new', 'processing', 'review'], true) ? [[self::b('✅ Bajarildi', "done:$id", 'success'), self::b('❌ Bekor + qaytarish', "cancel:$id", 'danger')]] : [];
        $k[] = [self::b('👤 Mijoz', "user:{$o['user_id']}"), self::b('⬅️ Orqaga', 'ords')];
        return ["📦 <b>Buyurtma №$id</b>\n\n👤 " . e($o['name']) . ($o['username'] ? ' @' . e($o['username']) : '') . "\n🛍 " . e($o['title']) . "\n🔢 {$o['qty']}" . ($o['target'] ? "\n🎯 <code>" . e($o['target'] === 'self' ? $o['user_id'] : $o['target']) . '</code>' : '') . "\n💵 " . money($o['price']) . "\n📊 " . Shop::STATUS[$o['status']]
            . ($o['external_id'] ? "\n🔌 API №" . e($o['external_id']) : '') . ($o['note'] ? "\n📝 " . e(cut($o['note'], 300)) : ''), Tg::inline($k)];
    }
    private static function stats(): string
    {
        $day = strtotime('today'); $q = fn($s, $p = []) => (int)DB::val($s, $p);
        $star = Tg::raw('getMyStarBalance');
        return "📊 <b>Statistika</b>\n\n👥 Foydalanuvchilar: <b>" . $q('SELECT COUNT(*) FROM users') . '</b> (bugun +' . $q('SELECT COUNT(*) FROM users WHERE created_at>=?', [$day]) . ")\n🟢 Bugun faol: " . $q('SELECT COUNT(*) FROM users WHERE seen_at>=?', [$day]) . "\n🚫 Botni bloklagan: " . $q('SELECT COUNT(*) FROM users WHERE blocked=1')
            . "\n\n📦 Bajarilgan: " . $q("SELECT COUNT(*) FROM orders WHERE status='done'") . ' ta, ' . money($q("SELECT COALESCE(SUM(price),0) FROM orders WHERE status='done'")) . "\n📦 Bugun: " . money($q("SELECT COALESCE(SUM(price),0) FROM orders WHERE status='done' AND created_at>=?", [$day]))
            . "\n\n💳 Kirim jami: " . money($q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='paid'")) . "\n💳 Kirim bugun: " . money($q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='paid' AND created_at>=?", [$day])) . "\n💰 Mijozlar balansida: " . money($q('SELECT COALESCE(SUM(balance),0) FROM users'))
            . "\n⭐️ Bot Stars balansi: " . ($star['ok'] ? $star['result']['amount'] : '—');
    }
}
