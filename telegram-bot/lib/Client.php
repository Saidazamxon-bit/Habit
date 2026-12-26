<?php
declare(strict_types=1);

final class Client
{
    private const MENU = [['🛍 Xizmatlar', '🛒 Buyurtmalarim'], ['💵 Hisobim', "💰 Hisob to'ldirish"], ['👥 Pul ishlash', '🎟 Promokod'], ['📞 Murojaat', "☎️ Qo'llab-quvvatlash"], ['🤝 Hamkorlik', '📖 Qoidalar']];

    public static function menu(int $uid): array
    {
        $r = array_map(fn($x) => array_map(fn($t) => ['text' => $t], $x), self::MENU);
        if (is_admin($uid)) $r[] = [['text' => '⚙️ Admin panel']];
        return ['keyboard' => $r, 'resize_keyboard' => true, 'is_persistent' => true];
    }
    private static function back(string $d, string $t = '⬅️ Orqaga'): array { return [Tg::btn($t, $d)]; }

    // --- Majburiy obuna ---
    public static function subscribed(array $u, bool $force): bool
    {
        $ch = DB::all('SELECT * FROM channels');
        if (!$ch || (!$force && $u['sub_at'] > time() - 300)) return true;
        foreach ($ch as $c) {
            $r = Tg::raw('getChatMember', ['chat_id' => $c['chat_id'], 'user_id' => (int)$u['id']]);
            // Bot kanalda admin bo'lmasa tekshirib bo'lmaydi: mijozlarni to'sib qo'ymaymiz
            if (!$r['ok']) { log_err("kanal {$c['chat_id']}: " . ($r['description'] ?? '')); continue; }
            $s = $r['result']['status'];
            if ($s === 'left' || $s === 'kicked' || ($s === 'restricted' && empty($r['result']['is_member']))) return false;
        }
        DB::run('UPDATE users SET sub_at=? WHERE id=?', [time(), $u['id']]);
        return true;
    }
    public static function askSub(int $uid): void
    {
        $k = array_map(fn($c) => [Tg::btn('📣 ' . $c['title'], $c['url'])], DB::all('SELECT * FROM channels ORDER BY id'));
        $k[] = [Tg::btn("✅ Obuna bo'ldim", 'sub', 'success')];
        Tg::send($uid, "📢 Botdan foydalanish uchun quyidagi kanallarga obuna bo'ling:", Tg::inline($k));
    }

    /** Telefon so'rash yoqilgan bo'lsa: raqam saqlangan bo'lsa true. */
    public static function phone(array $u, array $m): bool
    {
        if (DB::get('ask_phone') !== '1' || $u['phone']) return true;
        $c = $m['contact'] ?? null;
        // Birovning kontaktini yuborib o'tib ketolmaydi
        if ($c && (int)($c['user_id'] ?? 0) === (int)$u['id']) {
            DB::run('UPDATE users SET phone=? WHERE id=?', [cut($c['phone_number'], 30), $u['id']]); self::home($u); return false;
        }
        Tg::send((int)$u['id'], $c ? "❗️ O'zingizning raqamingizni pastdagi tugma orqali yuboring." : "📲 Davom etish uchun pastdagi tugma orqali telefon raqamingizni yuboring.",
            ['keyboard' => [[['text' => '📲 Telefon raqamni yuborish', 'request_contact' => true]]], 'resize_keyboard' => true]);
        return false;
    }

    public static function home(array $u): void
    {
        Bot::state((int)$u['id']);
        Tg::send((int)$u['id'], strtr(DB::get('text_start'), ['{name}' => e($u['name']), '{shop}' => e(DB::get('shop_name'))]), self::menu((int)$u['id']));
    }

    public static function message(array $u, array $m): void
    {
        $uid = (int)$u['id']; $text = trim((string)($m['text'] ?? '')); $key = Bot::key($text);
        $cmd = strtolower(explode('@', explode(' ', $text)[0])[0]);
        $known = true;
        switch (true) {
            case $cmd === '/start' || $key === 'Bosh menyu': self::home($u); break;
            case $key === 'Xizmatlar': self::cats($uid); break;
            case $key === 'Hisobim' || $cmd === '/balance': self::balance($u); break;
            case $key === "Hisob to'ldirish": self::topup($uid); break;
            case $key === 'Buyurtmalarim': self::orders($uid, null, 0); break;
            case $key === 'Promokod': Bot::state($uid, 'promo'); Tg::send($uid, '🎟 Promokodni yuboring:', Tg::inline([self::back('x', '❌ Bekor qilish')])); return;
            case $key === 'Pul ishlash': self::ref($u); break;
            case $key === "Qo'llab-quvvatlash" || $cmd === '/help':
                $s = ltrim(DB::get('support'), '@');
                Tg::send($uid, DB::get('text_help'), $s ? Tg::inline([[Tg::btn("👨‍💻 Adminga yozish", "https://t.me/$s")]]) : null); break;
            case $key === 'Hamkorlik': Tg::send($uid, DB::get('text_partner')); break;
            case $key === 'Murojaat': Bot::state($uid, 'ticket'); Tg::send($uid, '📞 Murojaatingizni yozing (matn yoki rasm). Admin shu bot orqali javob beradi:', Tg::inline([self::back('x', '❌ Bekor qilish')])); return;
            case $key === 'Qoidalar': Tg::send($uid, DB::get('text_rules')); break;
            default: $known = false;
        }
        if ($known) { if ($u['state'] !== '') Bot::state($uid); return; }

        $d = json_decode((string)$u['data'], true) ?: [];
        switch ($u['state']) {
            case 'ticket':
                Bot::state($uid);
                foreach ((array)cfg('admin_ids') as $a) Tg::raw('copyMessage', ['chat_id' => (int)$a, 'from_chat_id' => $uid, 'message_id' => $m['message_id']]);
                Tg::admins("📞 <b>Yangi murojaat</b>\n\n👤 " . e($u['name']) . ($u['username'] ? ' @' . e($u['username']) : '') . " (<code>$uid</code>)", Tg::inline([[Tg::btn('✍️ Javob berish', "a:write:$uid", 'success'), Tg::btn('👤 Mijoz', "a:user:$uid")]]));
                Tg::send($uid, '✅ Murojaatingiz yuborildi. Javobni shu yerda olasiz.'); return;
            case 'promo': Bot::state($uid); Tg::send($uid, Shop::promo($uid, $text)); return;
            case 'qty':
                $s = Shop::service((int)$d['sid']); $n = parse_int($text);
                if (!$s) { Bot::state($uid); Tg::send($uid, '⚠️ Xizmat vaqtincha mavjud emas.'); return; }
                if ($n === null || $n < $s['min_qty'] || $n > $s['max_qty']) { Tg::send($uid, "❗️ {$s['min_qty']} dan {$s['max_qty']} gacha son yuboring."); return; }
                self::next($u, $s, ['qty' => $n] + $d); return;
            case 'target':
                $s = Shop::service((int)$d['sid']);
                if (!$s) { Bot::state($uid); return; }
                if ($e = self::target($s, $text, $uid)) { Tg::send($uid, $e); return; }
                self::next($u, $s, ['target' => $text] + $d); return;
            case 'amount':
                $n = parse_int($text); $min = (int)DB::get('min_topup');
                if ($n === null || $n < $min || $n > 100000000) { Tg::send($uid, '❗️ Kamida ' . money($min) . ' yuboring. Faqat son yozing.'); return; }
                self::pay($uid, (string)$d['m'], $n); return;
            case 'receipt':
                if (empty($m['photo']) && empty($m['document'])) { Tg::send($uid, '📸 Chek rasmini yuboring.'); return; }
                $p = DB::row("SELECT * FROM payments WHERE id=? AND user_id=? AND status='draft'", [$d['pid'], $uid]);
                Bot::state($uid);
                if (!$p || !DB::run("UPDATE payments SET status='pending' WHERE id=? AND status='draft'", [$p['id']])) return;
                foreach ((array)cfg('admin_ids') as $a) Tg::raw('copyMessage', ['chat_id' => (int)$a, 'from_chat_id' => $uid, 'message_id' => $m['message_id']]);
                [$t, $k] = Admin::payCard((int)$p['id']); Tg::admins($t, $k);
                Tg::send($uid, "✅ Chek qabul qilindi. Admin tasdiqlagach, balansingiz to'ldiriladi."); return;
        }
        Tg::send($uid, "🤔 Tushunmadim. Menyudan tanlang:", self::menu($uid));
    }

    public static function callback(array $u, array $cb): void
    {
        $uid = (int)$u['id']; $mid = (int)$cb['message']['message_id']; $a = explode(':', $cb['data'] ?? '');
        $id = (int)($a[1] ?? 0);
        if ($a[0] !== 'ok') Tg::answer($cb['id']);
        switch ($a[0]) {
            case 'sub': Tg::raw('deleteMessage', ['chat_id' => $uid, 'message_id' => $mid]); self::home($u); break;
            case 'x': Bot::state($uid); Tg::edit($uid, $mid, '❌ Bekor qilindi.', Tg::inline([])); break;
            case 'cats': Bot::state($uid); self::cats($uid, $mid); break;
            case 'cat': self::cat($uid, $mid, $id); break;
            case 'srv': self::srv($uid, $mid, $id); break;
            case 'buy':
                if (!$s = Shop::service($id)) { Tg::send($uid, '⚠️ Xizmat vaqtincha mavjud emas.'); break; }
                self::next($u, $s, ['sid' => $id, 'mid' => $mid]); break;
            case 'self':
                $d = json_decode((string)$u['data'], true) ?: [];
                if ($u['state'] === 'target' && ($s = Shop::service((int)$d['sid'])) && $s['target'] === 'user') self::next($u, $s, ['target' => 'self'] + $d); break;
            case 'ok': self::confirm($u, $cb, $mid); break;
            case 'topup': self::topup($uid, $mid); break;
            case 'pm':
                $stars = ($a[1] ?? '') === 'stars';
                if ($stars ? (int)DB::get('stars_rate') < 1 : !DB::val('SELECT id FROM methods WHERE id=? AND active=1', [$id])) break;
                Bot::state($uid, 'amount', ['m' => $a[1]]);
                Tg::edit($uid, $mid, "💵 Qancha so'm qo'shmoqchisiz?\n\nEng kami: <b>" . money(DB::get('min_topup')) . '</b>', Tg::inline([self::back('topup')])); break;
            case 'ords': self::orders($uid, $mid, $id); break;
            case 'ord':
                $o = DB::row('SELECT * FROM orders WHERE id=? AND user_id=?', [$id, $uid]);
                if ($o) Tg::edit($uid, $mid, "📦 <b>Buyurtma №$id</b>\n\n🛍 " . e($o['title']) . ($o['qty'] > 1 ? "\n🔢 Soni: {$o['qty']}" : '')
                    . ($o['target'] && $o['target'] !== 'self' ? "\n👤 Kimga: " . e($o['target']) : '') . "\n💵 Narxi: " . money($o['price']) . "\n📊 Holati: " . Shop::STATUS[$o['status']]
                    . "\n📅 " . date('d.m.Y H:i', (int)$o['created_at']) . ($o['status'] === 'done' && $o['result'] ? "\n\n🔑 <code>" . e(cut($o['result'], 3000)) . '</code>' : ''), Tg::inline([self::back('ords:0')]));
        }
    }

    // --- Do'kon ---
    private static function cats(int $uid, ?int $mid = null): void
    {
        $k = array_map(fn($c) => [Tg::btn($c['title'], "cat:{$c['id']}")], DB::all('SELECT DISTINCT c.id,c.title,c.sort FROM categories c JOIN services s ON s.category_id=c.id WHERE c.active=1 AND s.active=1 AND s.price>0 ORDER BY c.sort,c.id'));
        Tg::edit($uid, $mid, $k ? "🛍 Bo'limni tanlang:" : '🛍 Hozircha xizmatlar yo\'q.', Tg::inline($k));
    }
    private static function cat(int $uid, int $mid, int $id): void
    {
        $c = DB::row('SELECT * FROM categories WHERE id=? AND active=1', [$id]);
        if (!$c) { self::cats($uid, $mid); return; }
        $k = array_map(fn($s) => [Tg::btn($s['title'] . ' — ' . money($s['price']) . ($s['qty'] ? '/dona' : ''), "srv:{$s['id']}")], DB::all('SELECT * FROM services WHERE category_id=? AND active=1 AND price>0 ORDER BY sort,id LIMIT 90', [$id]));
        $k[] = self::back('cats');
        Tg::edit($uid, $mid, '<b>' . e($c['title']) . "</b>\n\n👇 Xizmatni tanlang:", Tg::inline($k));
    }
    private static function srv(int $uid, int $mid, int $id): void
    {
        $s = Shop::service($id);
        if (!$s) { self::cats($uid, $mid); return; }
        Bot::state($uid);
        $t = '<b>' . e($s['title']) . '</b>' . ($s['descr'] ? "\n\n" . $s['descr'] : '') . "\n\n💵 Narxi: <b>" . money($s['price']) . '</b>' . ($s['qty'] ? " / dona\n🔢 {$s['min_qty']} dan {$s['max_qty']} gacha" : '');
        $k = []; $left = $s['fulfil'] === 'stock' ? Shop::stockLeft($id) : 1;
        if ($s['fulfil'] === 'stock') $t .= "\n📦 Qoldi: $left ta";
        if ($left) $k[] = [Tg::btn('🛒 Sotib olish', "buy:$id", 'success')];
        $k[] = self::back("cat:{$s['category_id']}");
        Tg::edit($uid, $mid, $t, Tg::inline($k));
    }

    private static function target(array $s, string $t, int $uid): ?string
    {
        return match ($s['target']) {
            'username' => preg_match('/^@?[A-Za-z]\w{3,31}$/', $t) ? null : "❗️ Username'ni @username ko'rinishida yuboring.",
            'link' => preg_match('~^https?://\S{4,240}$~', $t) ? null : '❗️ Havolani https:// bilan yuboring.',
            'user' => Shop::findUser($t, 0) ? null : "❗️ Bu odam botda topilmadi. U avval botga /start bosishi kerak.",
            default => $t !== '' && mb_strlen($t) <= 250 ? null : "❗️ 250 belgigacha matn yuboring.",
        };
    }

    /** Yetishmagan ma'lumotni so'raydi, hammasi bo'lsa tasdiqlashga chiqaradi. */
    private static function next(array $u, array $s, array $d): void
    {
        $uid = (int)$u['id']; $cancel = self::back('x', '❌ Bekor qilish');
        if ($s['qty'] && !isset($d['qty'])) { Bot::state($uid, 'qty', $d); Tg::send($uid, "🔢 Nechta kerak? ({$s['min_qty']} – {$s['max_qty']})", Tg::inline([$cancel])); return; }
        if ($s['target'] !== 'none' && !isset($d['target'])) {
            Bot::state($uid, 'target', $d);
            $ask = ['username' => "👤 Kimga? @username yuboring:", 'link' => '🔗 Havolani yuboring:', 'user' => "👤 Kimga? O'zingizga bo'lsa tugmani bosing, do'stingizga bo'lsa uning @username'ini yuboring:"][$s['target']] ?? "✍️ Kerakli ma'lumotni yuboring:";
            Tg::send($uid, $ask, Tg::inline($s['target'] === 'user' ? [[Tg::btn("🙋 O'zimga", 'self')], $cancel] : [$cancel])); return;
        }
        $qty = $d['qty'] ?? 1; $sum = $s['price'] * $qty;
        $d['nonce'] = bin2hex(random_bytes(4)); $d['price'] = (int)$s['price'];
        Bot::state($uid, 'confirm', $d);
        $t = "🧾 <b>Buyurtmani tasdiqlang</b>\n\n🛍 " . e($s['title']) . ($s['qty'] ? "\n🔢 Soni: $qty" : '') . (isset($d['target']) ? "\n👤 Kimga: " . ($d['target'] === 'self' ? "o'zingizga" : e($d['target'])) : '')
            . "\n💵 Jami: <b>" . money($sum) . "</b>\n💰 Balansingiz: " . money($u['balance']);
        if ($u['balance'] < $sum) Tg::send($uid, "$t\n\n❗️ Yana <b>" . money($sum - $u['balance']) . '</b> kerak.', Tg::inline([[Tg::btn("💳 Hisobni to'ldirish", 'topup', 'primary')], $cancel]));
        else Tg::send($uid, $t, Tg::inline([[Tg::btn('✅ Tasdiqlash', "ok:{$d['nonce']}", 'success')], $cancel]));
    }

    private static function confirm(array $u, array $cb, int $mid): void
    {
        $uid = (int)$u['id']; $d = json_decode((string)$u['data'], true) ?: [];
        $nonce = explode(':', $cb['data'])[1] ?? '';
        // Holat bazada bir marta bo'shaydi: tugma ikki marta bosilsa ham bitta buyurtma chiqadi
        if (($d['nonce'] ?? null) !== $nonce || !DB::run("UPDATE users SET state='', data='' WHERE id=? AND state='confirm' AND data=?", [$uid, $u['data']])) { Tg::answer($cb['id'], 'Bu buyurtma eskirgan', true); return; }
        Tg::answer($cb['id'], '⏳ Bajarilmoqda...');
        $s = Shop::service((int)$d['sid']);
        if (!$s || (int)$s['price'] !== $d['price']) { Tg::edit($uid, $mid, "⚠️ Xizmat narxi o'zgardi yoki u o'chirildi. Qaytadan tanlang.", Tg::inline([self::back('cats', '🛍 Xizmatlar')])); return; }
        Tg::edit($uid, $mid, '⏳ Buyurtma qabul qilinmoqda...', Tg::inline([]));
        $r = Shop::buy($uid, $s, (int)($d['qty'] ?? 1), (string)($d['target'] ?? ''));
        if (is_string($r)) { Tg::edit($uid, $mid, '❌ ' . e($r), Tg::inline([])); return; }
        $st = DB::val('SELECT status FROM orders WHERE id=?', [$r]);
        Tg::edit($uid, $mid, "📦 <b>Buyurtma №$r</b>\n\n🛍 " . e($s['title']) . "\n📊 " . Shop::STATUS[$st], Tg::inline([]));
    }

    private static function orders(int $uid, ?int $mid, int $page): void
    {
        $page = max(0, $page);
        $rows = DB::all('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 9 OFFSET ' . $page * 8, [$uid]);
        $k = array_map(fn($o) => [Tg::btn(mb_substr(Shop::STATUS[$o['status']], 0, 1) . " №{$o['id']} " . cut($o['title'], 30), "ord:{$o['id']}")], array_slice($rows, 0, 8));
        $nav = [];
        if ($page) $nav[] = Tg::btn('⬅️', 'ords:' . ($page - 1));
        if (count($rows) > 8) $nav[] = Tg::btn('➡️', 'ords:' . ($page + 1));
        if ($nav) $k[] = $nav;
        Tg::edit($uid, $mid, $rows ? '📦 Buyurtmalaringiz:' : "📦 Sizda hali buyurtma yo'q.", Tg::inline($k));
    }

    // --- Balans ---
    private static function balance(array $u): void
    {
        $o = DB::row("SELECT COUNT(*) n, COALESCE(SUM(price),0) s FROM orders WHERE user_id=? AND status='done'", [$u['id']]);
        Tg::send((int)$u['id'], "💰 <b>Hisobingiz</b>\n\n🆔 ID: <code>{$u['id']}</code>\n💵 Balans: <b>" . money($u['balance']) . "</b>\n📦 Xaridlar: {$o['n']} ta, " . money($o['s']), Tg::inline([[Tg::btn("💳 Hisobni to'ldirish", 'topup', 'primary')]]));
    }
    private static function topup(int $uid, ?int $mid = null): void
    {
        Bot::state($uid); $k = [];
        if ((int)DB::get('stars_rate') > 0) $k[] = [Tg::btn('⭐️ Telegram Stars (avtomatik)', 'pm:stars')];
        foreach (DB::all('SELECT * FROM methods WHERE active=1 ORDER BY id') as $m) $k[] = [Tg::btn($m['title'], "pm:{$m['id']}")];
        Tg::edit($uid, $mid, $k ? "💳 To'lov turini tanlang:" : "💳 To'lov turlari hali qo'shilmagan.", Tg::inline($k));
    }
    private static function pay(int $uid, string $m, int $n): void
    {
        if ($m === 'stars') {
            Bot::state($uid); $rate = (int)DB::get('stars_rate');
            if ($rate < 1) return;
            $stars = (int)ceil($n / $rate);
            if ($stars > 10000) { Tg::send($uid, '❗️ Bir martada ko\'pi bilan ' . money(10000 * $rate) . ' to\'ldirish mumkin.'); return; }
            $id = DB::insert('payments', ['user_id' => $uid, 'method' => 'Stars', 'amount' => $n, 'stars' => $stars, 'status' => 'pending', 'created_at' => time()]);
            Tg::raw('sendInvoice', ['chat_id' => $uid, 'title' => "Hisobni to'ldirish", 'description' => "Balansga " . money($n) . " qo'shiladi", 'payload' => "topup:$id", 'provider_token' => '', 'currency' => 'XTR', 'prices' => [['label' => 'Balans', 'amount' => $stars]]]);
            return;
        }
        $r = DB::row('SELECT * FROM methods WHERE id=? AND active=1', [$m]);
        if (!$r) { Bot::state($uid); return; }
        $id = DB::insert('payments', ['user_id' => $uid, 'method' => $r['title'], 'amount' => $n, 'status' => 'draft', 'created_at' => time()]);
        Bot::state($uid, 'receipt', ['pid' => $id]);
        Tg::send($uid, '<b>' . e($r['title']) . "</b>\n\n" . $r['details'] . "\n\n💵 Summa: <b>" . money($n) . "</b>\n\n📸 To'lagach, chek rasmini shu yerga yuboring.", Tg::inline([self::back('x', '❌ Bekor qilish')]));
    }
    private static function stars(string $payload, int $uid, string $cur, int $total): ?array
    {
        if (!preg_match('~^topup:(\d+)$~', $payload, $m) || $cur !== 'XTR') return null;
        return DB::row("SELECT * FROM payments WHERE id=? AND user_id=? AND stars=? AND status='pending'", [$m[1], $uid, $total]);
    }
    public static function preCheckout(array $q): void
    {
        $ok = (bool)self::stars($q['invoice_payload'], (int)$q['from']['id'], $q['currency'], (int)$q['total_amount']);
        Tg::raw('answerPreCheckoutQuery', ['pre_checkout_query_id' => $q['id'], 'ok' => $ok] + ($ok ? [] : ['error_message' => "Bu hisob eskirgan. Botda qaytadan to'lov oching."]));
    }
    public static function starsPaid(int $uid, array $s): void
    {
        $p = self::stars($s['invoice_payload'], $uid, $s['currency'], (int)$s['total_amount']);
        if (!$p || !Shop::pay((int)$p['id'], $s['telegram_payment_charge_id'])) Tg::admins("⚠️ Hisobga tushmagan Stars to'lovi: $uid, {$s['total_amount']} ⭐️\n<code>" . e($s['telegram_payment_charge_id']) . '</code>');
    }

    private static function ref(array $u): void
    {
        $bot = DB::get('bot_username');
        if ($bot === '') { $bot = Tg::raw('getMe')['result']['username'] ?? ''; if ($bot) DB::set('bot_username', $bot); }
        $n = DB::val('SELECT COUNT(*) FROM users WHERE ref_by=?', [$u['id']]); $pc = (int)DB::get('ref_percent');
        Tg::send((int)$u['id'], "👥 <b>Do'st taklif qiling</b>\n\n" . ($pc ? "Do'stingiz hisobini har safar to'ldirganda sizga <b>$pc%</b> bonus tushadi.\n\n" : '') . "🔗 https://t.me/$bot?start={$u['id']}\n\n👤 Takliflar: $n ta\n💵 Bonus: " . money($u['ref_earned']));
    }
}
