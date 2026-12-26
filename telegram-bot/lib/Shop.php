<?php
declare(strict_types=1);

/** Pul va buyurtmalar. Har bir o'tkazma shartli UPDATE bilan — ikki marta bosilsa ham bir marta bajariladi. */
final class Shop
{
    public const STATUS = ['new' => '🕓 Yangi', 'processing' => '⏳ Bajarilmoqda', 'review' => '⏳ Tekshirilmoqda', 'done' => '✅ Bajarildi', 'canceled' => '❌ Bekor qilindi'];

    public static function service(int $id): ?array
    {
        return DB::row('SELECT s.* FROM services s JOIN categories c ON c.id=s.category_id WHERE s.id=? AND s.active=1 AND c.active=1 AND s.price>0', [$id]);
    }
    public static function stockLeft(int $sid): int { return (int)DB::val('SELECT COUNT(*) FROM stock WHERE service_id=? AND order_id IS NULL', [$sid]); }

    /** Buyurtma raqami yoki xato matni. */
    public static function buy(int $uid, array $s, int $qty, string $target)
    {
        $price = (int)$s['price'] * $qty;
        try {
            $id = DB::tx(function () use ($uid, $s, $qty, $target, $price) {
                if (!DB::run('UPDATE users SET balance=balance-? WHERE id=? AND balance>=?', [$price, $uid, $price])) throw new DomainException("Balansda mablag' yetarli emas");
                $id = DB::insert('orders', ['user_id' => $uid, 'service_id' => $s['id'], 'title' => $s['title'], 'qty' => $qty, 'target' => $target, 'price' => $price, 'status' => 'new', 'created_at' => time(), 'updated_at' => time()]);
                if ($s['fulfil'] === 'stock') {
                    $got = 0;
                    foreach (DB::all('SELECT id FROM stock WHERE service_id=? AND order_id IS NULL ORDER BY id LIMIT ' . ($qty + 20), [$s['id']]) as $r) {
                        if ($got < $qty) $got += DB::run('UPDATE stock SET order_id=? WHERE id=? AND order_id IS NULL', [$id, $r['id']]);
                    }
                    if ($got < $qty) throw new DomainException('Bu mahsulot hozircha tugagan');
                }
                return $id;
            });
        } catch (DomainException $x) { return $x->getMessage(); }
        self::fulfil($id);
        return $id;
    }

    private static function fulfil(int $id): void
    {
        $o = DB::row('SELECT * FROM orders WHERE id=?', [$id]);
        $s = DB::row('SELECT * FROM services WHERE id=?', [$o['service_id']]);
        switch ($s['fulfil']) {
            case 'stock':
                self::done($id, implode("\n", array_column(DB::all('SELECT content FROM stock WHERE order_id=? ORDER BY id', [$id]), 'content'))); return;
            case 'premium': case 'gift':
                $to = (int)self::findUser($o['target'], (int)$o['user_id']);
                if (!$to) { self::cancel($id, 'Qabul qiluvchi topilmadi'); return; }
                $m = (int)$s['ref'];
                $r = $s['fulfil'] === 'premium'
                    ? Tg::raw('giftPremiumSubscription', ['user_id' => $to, 'month_count' => $m, 'star_count' => [3 => 1000, 6 => 1500, 12 => 2500][$m] ?? 0])
                    : Tg::raw('sendGift', ['user_id' => $to, 'gift_id' => $s['ref']]);
                if ($r['ok']) { self::done($id); return; }
                if (!empty($r['network']) || ($r['error_code'] ?? 0) >= 500) { self::review($id, 'Telegram javob bermadi'); return; }
                self::cancel($id, 'Telegram: ' . ($r['description'] ?? '')); return;
            case 'api':
                $p = DB::row('SELECT * FROM providers WHERE id=?', [$s['provider_id']]);
                if (!$p) { self::cancel($id, 'API ulanmagan'); return; }
                DB::run("UPDATE orders SET status='review', note='API javobi kutilmoqda' WHERE id=?", [$id]);
                self::apply($id, Provider::order($p, $s, $o)); return;
            default:
                self::notify($id, '🆕 Yangi buyurtma');
        }
    }

    private static function apply(int $id, array $r): void
    {
        switch ($r['state']) {
            case 'done': DB::run('UPDATE orders SET external_id=COALESCE(?,external_id) WHERE id=?', [$r['id'] ?? null, $id]); self::done($id, $r['result'] ?? ''); break;
            case 'rejected': self::cancel($id, $r['note'] ?? ''); break;
            case 'unknown': self::review($id, $r['note'] ?? ''); break;
            case 'processing': if (isset($r['id'])) DB::run("UPDATE orders SET status='processing', external_id=?, note=NULL, updated_at=? WHERE id=?", [$r['id'], time(), $id]);
        }
    }

    /** Cron: API buyurtmalari holatini tekshiradi. */
    public static function poll(): void
    {
        foreach (DB::all("SELECT o.* FROM orders o JOIN services s ON s.id=o.service_id WHERE o.status='processing' AND s.fulfil='api' AND o.external_id IS NOT NULL ORDER BY o.updated_at LIMIT 30") as $o) {
            DB::run('UPDATE orders SET updated_at=? WHERE id=?', [time(), $o['id']]);
            $s = DB::row('SELECT * FROM services WHERE id=?', [$o['service_id']]);
            if ($p = DB::row('SELECT * FROM providers WHERE id=?', [$s['provider_id']])) self::apply((int)$o['id'], Provider::status($p, $s, $o));
        }
        // Jarayon o'rtasida uzilib qolgan API buyurtmalari
        foreach (DB::all("SELECT id FROM orders WHERE status='review' AND note='API javobi kutilmoqda' AND updated_at<?", [time() - 300]) as $o) self::review((int)$o['id'], 'Jarayon uzilib qolgan');
    }

    public static function done(int $id, string $result = ''): bool
    {
        if (!DB::run("UPDATE orders SET status='done', result=?, note=NULL, updated_at=? WHERE id=? AND status IN ('new','processing','review')", [$result, time(), $id])) return false;
        $o = DB::row('SELECT * FROM orders WHERE id=?', [$id]);
        Tg::send((int)$o['user_id'], "✅ <b>Buyurtma №$id bajarildi</b>\n\n🛍 " . e($o['title']) . ($result !== '' ? "\n\n🔑 <code>" . e(cut($result, 3000)) . '</code>' : ''));
        return true;
    }
    public static function cancel(int $id, string $why = ''): bool
    {
        $ok = DB::tx(function () use ($id, $why) {
            if (!DB::run("UPDATE orders SET status='canceled', note=?, updated_at=? WHERE id=? AND status IN ('new','processing','review')", [$why, time(), $id])) return false;
            DB::run('UPDATE stock SET order_id=NULL WHERE order_id=?', [$id]);
            $o = DB::row('SELECT * FROM orders WHERE id=?', [$id]);
            DB::run('UPDATE users SET balance=balance+? WHERE id=?', [$o['price'], $o['user_id']]);
            return true;
        });
        if (!$ok) return false;
        $o = DB::row('SELECT * FROM orders WHERE id=?', [$id]);
        Tg::send((int)$o['user_id'], "❌ <b>Buyurtma №$id bekor qilindi</b>\n\n💰 " . money($o['price']) . ' balansingizga qaytarildi.');
        if ($why !== '') Tg::admins("⚠️ Buyurtma №$id bekor bo'ldi, pul qaytarildi\n" . e($why));
        return true;
    }
    private static function review(int $id, string $why): void
    {
        DB::run("UPDATE orders SET status='review', note=?, updated_at=? WHERE id=?", [$why, time(), $id]);
        self::notify($id, "⚠️ Natija noaniq, tekshiring ($why)");
    }
    private static function notify(int $id, string $head): void { [$t, $k] = Admin::orderCard($id); Tg::admins('<b>' . e($head) . "</b>\n\n$t", $k); }

    /** @username yoki "o'zim" bo'yicha bot foydalanuvchisi. */
    public static function findUser(?string $t, int $self): ?int
    {
        $t = ltrim(trim((string)$t), '@');
        if ($t === '' || $t === 'self') return $self;
        if (ctype_digit($t)) $id = DB::val('SELECT id FROM users WHERE id=?', [$t]);
        else $id = DB::val('SELECT id FROM users WHERE LOWER(username)=?', [mb_strtolower($t)]);
        return $id ? (int)$id : null;
    }

    /** To'lovni bir marta tasdiqlaydi va balansga qo'shadi. */
    public static function pay(int $pid, ?string $charge = null): bool
    {
        $r = DB::tx(function () use ($pid, $charge) {
            if (!DB::run("UPDATE payments SET status='paid', charge_id=? WHERE id=? AND status='pending'", [$charge, $pid])) return null;
            $p = DB::row('SELECT * FROM payments WHERE id=?', [$pid]);
            DB::run('UPDATE users SET balance=balance+? WHERE id=?', [$p['amount'], $p['user_id']]);
            $ref = DB::val('SELECT ref_by FROM users WHERE id=?', [$p['user_id']]);
            $bonus = $ref ? intdiv((int)$p['amount'] * (int)DB::get('ref_percent'), 100) : 0;
            if ($bonus > 0) DB::run('UPDATE users SET balance=balance+?, ref_earned=ref_earned+? WHERE id=?', [$bonus, $bonus, $ref]);
            return [$p, $ref, $bonus];
        });
        if (!$r) return false;
        [$p, $ref, $bonus] = $r;
        Tg::send((int)$p['user_id'], "✅ Hisobingiz <b>" . money($p['amount']) . "</b> ga to'ldirildi.");
        if ($bonus > 0) Tg::send((int)$ref, "👥 Taklif qilgan do'stingiz hisobini to'ldirdi. Sizga <b>" . money($bonus) . '</b> bonus!');
        return true;
    }

    public static function promo(int $uid, string $code): string
    {
        $p = DB::row('SELECT * FROM promos WHERE code=?', [mb_strtoupper(trim($code))]);
        if (!$p) return "❌ Bunday promokod yo'q.";
        try {
            DB::tx(function () use ($uid, $p) {
                if (!DB::insert('promo_uses', ['promo_id' => $p['id'], 'user_id' => $uid], true)) throw new DomainException('❌ Siz bu promokodni ishlatgansiz.');
                if (!DB::run('UPDATE promos SET used=used+1 WHERE id=? AND used<max_uses', [$p['id']])) throw new DomainException('⛔️ Promokod limiti tugagan.');
                DB::run('UPDATE users SET balance=balance+? WHERE id=?', [$p['amount'], $uid]);
            });
        } catch (DomainException $x) { return $x->getMessage(); }
        return '🎉 Balansingizga <b>' . money($p['amount']) . "</b> qo'shildi!";
    }
}
