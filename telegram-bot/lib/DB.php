<?php
declare(strict_types=1);

final class DB
{
    private static ?PDO $pdo = null;
    private static array $settings = [];

    public static function pdo(): PDO
    {
        if (!self::$pdo) {
            self::$pdo = new PDO((string)cfg('dsn'), cfg('db_user'), cfg('db_pass'), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            if (self::lite()) self::$pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=8000');
        }
        return self::$pdo;
    }
    public static function lite(): bool { return str_starts_with((string)cfg('dsn'), 'sqlite'); }

    /** So'rovni bajaradi, o'zgargan qatorlar sonini qaytaradi. */
    public static function run(string $sql, array $p = []): int
    {
        $s = self::pdo()->prepare($sql); $s->execute($p); return $s->rowCount();
    }
    public static function all(string $sql, array $p = []): array
    {
        $s = self::pdo()->prepare($sql); $s->execute($p); return $s->fetchAll();
    }
    public static function row(string $sql, array $p = []): ?array { return self::all($sql, $p)[0] ?? null; }
    public static function val(string $sql, array $p = []) { $r = self::row($sql, $p); return $r ? reset($r) : null; }

    public static function insert(string $table, array $d, bool $ignore = false): int
    {
        $verb = $ignore ? (self::lite() ? 'INSERT OR IGNORE' : 'INSERT IGNORE') : 'INSERT';
        $n = self::run("$verb INTO $table (" . implode(',', array_keys($d)) . ') VALUES (' . implode(',', array_fill(0, count($d), '?')) . ')', array_values($d));
        return $n ? (int)(self::pdo()->lastInsertId() ?: 1) : 0;
    }
    public static function tx(callable $f)
    {
        self::pdo()->beginTransaction();
        try { $r = $f(); self::pdo()->commit(); return $r; }
        catch (Throwable $t) { if (self::pdo()->inTransaction()) self::pdo()->rollBack(); throw $t; }
    }

    public static function get(string $k, string $def = ''): string
    {
        if (!self::$settings) foreach (self::all('SELECT k,v FROM settings') as $r) self::$settings[$r['k']] = (string)$r['v'];
        return self::$settings[$k] ?? $def;
    }
    public static function set(string $k, string $v): void
    {
        self::run('REPLACE INTO settings (k,v) VALUES (?,?)', [$k, $v]);
        self::$settings = [];
    }

    private const VERSION = '3';
    /** Fayllar yangilangan bo'lsa, bazani o'zi yangilaydi. */
    public static function upgrade(): void { if (self::get('schema') !== self::VERSION) self::migrate(); }

    public static function migrate(): void
    {
        $id = self::lite() ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT NOT NULL AUTO_INCREMENT PRIMARY KEY';
        $end = self::lite() ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
        foreach ([
            'users' => "id BIGINT PRIMARY KEY, name VARCHAR(255), username VARCHAR(64), balance BIGINT NOT NULL DEFAULT 0, ref_by BIGINT, ref_earned BIGINT NOT NULL DEFAULT 0, phone VARCHAR(32), banned INT NOT NULL DEFAULT 0, blocked INT NOT NULL DEFAULT 0, state VARCHAR(64) NOT NULL DEFAULT '', data TEXT, sub_at INT NOT NULL DEFAULT 0, seen_at INT NOT NULL DEFAULT 0, created_at INT NOT NULL",
            'categories' => "id $id, title VARCHAR(255) NOT NULL, sort INT NOT NULL DEFAULT 0, active INT NOT NULL DEFAULT 1",
            'services' => "id $id, category_id INT NOT NULL, title VARCHAR(255) NOT NULL, descr TEXT, qty INT NOT NULL DEFAULT 0, price BIGINT NOT NULL DEFAULT 0, min_qty INT NOT NULL DEFAULT 1, max_qty INT NOT NULL DEFAULT 1000, target VARCHAR(16) NOT NULL DEFAULT 'none', fulfil VARCHAR(16) NOT NULL DEFAULT 'manual', provider_id INT, ref VARCHAR(255), auto_price INT NOT NULL DEFAULT 0, sort INT NOT NULL DEFAULT 0, active INT NOT NULL DEFAULT 0",
            'stock' => "id $id, service_id INT NOT NULL, content TEXT NOT NULL, order_id INT",
            'providers' => "id $id, title VARCHAR(255) NOT NULL, api_key TEXT, config TEXT NOT NULL",
            'orders' => "id $id, user_id BIGINT NOT NULL, service_id INT NOT NULL, title VARCHAR(255) NOT NULL, qty INT NOT NULL, target VARCHAR(255), price BIGINT NOT NULL, status VARCHAR(16) NOT NULL, external_id VARCHAR(255), result TEXT, note TEXT, created_at INT NOT NULL, updated_at INT NOT NULL",
            'methods' => "id $id, title VARCHAR(255) NOT NULL, details TEXT, active INT NOT NULL DEFAULT 1",
            'payments' => "id $id, user_id BIGINT NOT NULL, method VARCHAR(255) NOT NULL, amount BIGINT NOT NULL, stars INT NOT NULL DEFAULT 0, status VARCHAR(16) NOT NULL, charge_id VARCHAR(255), created_at INT NOT NULL",
            'promos' => "id $id, code VARCHAR(64) NOT NULL UNIQUE, amount BIGINT NOT NULL, max_uses INT NOT NULL, used INT NOT NULL DEFAULT 0",
            'promo_uses' => 'promo_id INT NOT NULL, user_id BIGINT NOT NULL, PRIMARY KEY (promo_id,user_id)',
            'channels' => "id $id, chat_id VARCHAR(64) NOT NULL, title VARCHAR(255) NOT NULL, url VARCHAR(255) NOT NULL",
            'settings' => 'k VARCHAR(64) PRIMARY KEY, v TEXT',
            'emojis' => 'ch VARCHAR(64) PRIMARY KEY, eid VARCHAR(32) NOT NULL, manual INT NOT NULL DEFAULT 0',
            'broadcasts' => "id $id, chat_id BIGINT NOT NULL, message_id BIGINT NOT NULL, last_user BIGINT NOT NULL DEFAULT 0, sent INT NOT NULL DEFAULT 0, failed INT NOT NULL DEFAULT 0, status VARCHAR(16) NOT NULL",
            'seen_updates' => 'id BIGINT PRIMARY KEY, at INT NOT NULL',
        ] as $t => $cols) self::pdo()->exec("CREATE TABLE IF NOT EXISTS $t ($cols)$end");

        // Eski versiyadan yangilash
        foreach (['users' => 'phone VARCHAR(32)', 'services' => 'auto_price INT NOT NULL DEFAULT 0'] as $t => $col) {
            try { self::pdo()->query('SELECT ' . explode(' ', $col)[0] . " FROM $t LIMIT 1"); } catch (PDOException) { self::pdo()->exec("ALTER TABLE $t ADD COLUMN $col"); }
        }

        foreach ([
            'shop_name' => "Mening do'konim", 'active' => '1', 'premium' => '0', 'min_topup' => '5000', 'stars_rate' => '0', 'ref_percent' => '0', 'support' => '', 'ask_phone' => '0',
            'packs' => 'RestrictedEmoji,NewsEmoji',
            'text_start' => "👋 <b>Assalomu alaykum, {name}!</b>\n\n😎 <b>{shop}</b> botiga xush kelibsiz!\n\n<blockquote>💎 Telegram Premium\n⭐️ Telegram Stars\n🎁 Sovg'alar\n🔑 Obunalar</blockquote>\n\n👇 Kerakli bo'limni tanlang:",
            'text_help' => '📞 Savolingiz bormi? Adminga yozing.',
            'text_partner' => '🤝 Hamkorlik bo\'yicha adminga yozing.',
            'text_rules' => "📖 <b>Qoidalar</b>\n\n1️⃣ Buyurtmadan oldin ma'lumotni tekshiring.\n2️⃣ Xizmat bajarilmasa, pul balansga qaytariladi.",
        ] as $k => $v) self::insert('settings', ['k' => $k, 'v' => $v], true);

        $first = self::get('schema') === '';
        self::set('schema', self::VERSION);
        if ($first && !self::val('SELECT COUNT(*) FROM categories')) {
            // Namuna: narxni admin kiritib yoqadi, shu sabab xizmatlar o'chiq turadi.
            $p = self::insert('categories', ['title' => '💎 Telegram Premium', 'sort' => 1]);
            foreach ([3, 6, 12] as $i => $m) self::insert('services', ['category_id' => $p, 'title' => "💎 Premium $m oy", 'target' => 'user', 'fulfil' => 'premium', 'ref' => (string)$m, 'sort' => $i]);
            $s = self::insert('categories', ['title' => '⭐️ Telegram Stars', 'sort' => 2]);
            self::insert('services', ['category_id' => $s, 'title' => '⭐️ Stars', 'qty' => 1, 'min_qty' => 50, 'max_qty' => 10000, 'target' => 'username', 'fulfil' => 'manual']);
            self::insert('categories', ['title' => "🎁 Sovg'alar", 'sort' => 3]);
            $o = self::insert('categories', ['title' => '🔑 Obunalar', 'sort' => 4]);
            self::insert('services', ['category_id' => $o, 'title' => '🔑 Gemini Pro', 'fulfil' => 'stock']);
        }
    }
}
