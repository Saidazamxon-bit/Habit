<?php
declare(strict_types=1);

/** Istalgan JSON API'ni sozlama orqali ulaydi: buyurtma berish, holatini tekshirish, balans. */
final class Provider
{
    /** @var callable|null testlar uchun */
    public static $mock = null;

    public static function template(string $url): array
    {
        $h = ['Authorization' => 'Bearer {key}'];
        return [
            // fx: API narxining 1 birligi necha so'm; markup: ustama foizi
            'fx' => 1, 'markup' => 20,
            'order' => ['method' => 'POST', 'url' => $url, 'type' => 'json', 'headers' => $h,
                'body' => ['service' => '{service}', 'target' => '{target}', 'quantity' => '{quantity}', 'order_id' => '{order_id}'],
                'ok_path' => '', 'ok_value' => '', 'id_path' => 'order_id', 'result_path' => '', 'error_path' => 'message', 'instant' => false],
            'status' => ['method' => 'GET', 'url' => '', 'headers' => $h, 'path' => 'status', 'result_path' => '', 'done' => ['completed', 'success', 'done'], 'failed' => ['failed', 'canceled', 'error']],
            'balance' => ['method' => 'GET', 'url' => '', 'headers' => $h, 'path' => 'balance'],
            'list' => ['method' => 'GET', 'url' => '', 'headers' => $h, 'items_path' => '', 'id' => 'id', 'name' => 'name', 'price' => 'price', 'min' => 'min', 'max' => 'max'],
        ];
    }

    /** Xato bo'lsa sabab matni. */
    public static function validate($c): ?string
    {
        if (!is_array($c)) return "JSON noto'g'ri yozilgan";
        if (!is_array($c['order'] ?? null) || empty($c['order']['url'])) return "order.url kiritilmagan";
        foreach (['order', 'status', 'balance', 'list'] as $k) {
            $u = $c[$k]['url'] ?? '';
            if (!is_string($u) || ($u !== '' && !str_starts_with($u, 'https://'))) return "$k.url https:// bilan boshlanishi kerak";
            foreach (['headers', 'body'] as $f) if (isset($c[$k][$f]) && !is_array($c[$k][$f])) return "$k.$f obyekt bo'lishi kerak";
        }
        if (!empty($c['status']['url']) && empty($c['status']['path'])) return 'status.path kiritilmagan';
        if (!is_numeric($c['fx'] ?? 1) || !is_numeric($c['markup'] ?? 0) || ($c['fx'] ?? 1) <= 0 || ($c['markup'] ?? 0) < 0) return "fx va markup musbat son bo'lishi kerak";
        return null;
    }

    public static function path($j, string $path)
    {
        if ($path === '') return null;
        foreach (explode('.', $path) as $k) { if (!is_array($j) || !array_key_exists($k, $j)) return null; $j = $j[$k]; }
        return $j;
    }
    private static function str($v): string { return is_bool($v) ? ($v ? 'true' : 'false') : (is_scalar($v) ? (string)$v : ($v === null ? '' : json_encode($v, JSON_UNESCAPED_UNICODE))); }

    private static function fill($v, array $vars)
    {
        if (is_array($v)) return array_map(fn($x) => self::fill($x, $vars), $v);
        if (!is_string($v)) return $v;
        if ($v === '{quantity}') return (int)$vars['{quantity}'];
        return strtr($v, $vars);
    }

    /** @return array{0:int,1:mixed} HTTP kodi (0 = tarmoq xatosi) va JSON */
    private static function http(array $c, array $vars): array
    {
        $url = strtr($c['url'], array_map('rawurlencode', $vars));
        $body = self::fill($c['body'] ?? [], $vars);
        $method = strtoupper($c['method'] ?? 'POST'); $form = ($c['type'] ?? 'json') === 'form';
        $h = ['Accept: application/json'];
        foreach ($c['headers'] ?? [] as $k => $v) $h[] = str_replace(["\r", "\n"], '', $k . ': ' . strtr((string)$v, $vars));
        if ($method === 'GET' && $body) $url .= (str_contains($url, '?') ? '&' : '?') . http_build_query($body);
        if (self::$mock) return (self::$mock)($method, $url, $h, $body);
        $o = [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 25, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_CUSTOMREQUEST => $method];
        if ($method !== 'GET') { $h[] = 'Content-Type: ' . ($form ? 'application/x-www-form-urlencoded' : 'application/json'); $o[CURLOPT_POSTFIELDS] = $form ? http_build_query($body) : json_encode($body ?: new stdClass, JSON_UNESCAPED_UNICODE); }
        $ch = curl_init($url); curl_setopt_array($ch, $o + [CURLOPT_HTTPHEADER => $h]);
        $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        if ($r === false) { log_err('provider: ' . curl_error($ch)); $code = 0; }
        curl_close($ch);
        return [$code, is_string($r) ? json_decode($r, true) : null];
    }
    private static function vars(array $p, array $o = [], ?array $s = null): array
    {
        return ['{key}' => (string)$p['api_key'], '{service}' => (string)($s['ref'] ?? ''), '{target}' => ltrim((string)($o['target'] ?? ''), '@'),
            '{quantity}' => (string)($o['qty'] ?? 1), '{order_id}' => (string)($o['id'] ?? ''), '{external_id}' => (string)($o['external_id'] ?? '')];
    }

    /** state: done | processing | rejected (pul qaytariladi) | unknown (admin tekshiradi) */
    public static function order(array $p, array $s, array $o): array
    {
        $c = json_decode($p['config'], true)['order'];
        [$code, $j] = self::http($c, self::vars($p, $o, $s));
        $err = cut(self::str(self::path($j, $c['error_path'] ?? '')), 200);
        // 4xx — aniq rad etilgan. Tarmoq xatosi/5xx/408 da buyurtma o'tgan bo'lishi mumkin: pul avtomatik qaytarilmaydi.
        if ($code >= 400 && $code < 500 && $code !== 408 && $code !== 409) return ['state' => 'rejected', 'note' => "HTTP $code $err"];
        if ($code < 200 || $code >= 300 || !is_array($j)) return ['state' => 'unknown', 'note' => "HTTP $code $err"];
        if (($c['ok_path'] ?? '') !== '' && self::str(self::path($j, $c['ok_path'])) !== self::str($c['ok_value'] ?? '')) return ['state' => 'rejected', 'note' => $err ?: 'API rad etdi'];
        $id = self::str(self::path($j, $c['id_path'] ?? ''));
        $res = self::str(self::path($j, $c['result_path'] ?? ''));
        if (!empty($c['instant'])) return ['state' => 'done', 'id' => $id, 'result' => $res];
        if ($id === '') return ['state' => 'unknown', 'note' => 'Javobda buyurtma raqami topilmadi: ' . cut(self::str($j), 200)];
        return ['state' => 'processing', 'id' => $id, 'result' => $res];
    }

    public static function status(array $p, array $s, array $o): array
    {
        $c = json_decode($p['config'], true)['status'] ?? [];
        if (empty($c['url'])) return ['state' => 'processing'];
        [$code, $j] = self::http($c, self::vars($p, $o, $s));
        if ($code < 200 || $code >= 300) return ['state' => 'processing'];
        $st = mb_strtolower(self::str(self::path($j, $c['path'])));
        $in = fn($l) => in_array($st, array_map(fn($x) => mb_strtolower(self::str($x)), (array)$l), true);
        if ($in($c['done'] ?? [])) return ['state' => 'done', 'result' => self::str(self::path($j, $c['result_path'] ?? ''))];
        return $in($c['failed'] ?? []) ? ['state' => 'rejected', 'note' => "API holati: $st"] : ['state' => 'processing'];
    }

    /** Balans yoki katalog so'rovining xom javobi: admin maydon nomlarini shundan ko'radi. */
    public static function probe(array $p, string $sec): array
    {
        $c = json_decode($p['config'], true)[$sec] ?? [];
        return empty($c['url']) ? [0, null] : self::http($c, self::vars($p));
    }

    /** JSON ichidagi barcha yo'llar: ['data.id' => '55', ...] */
    public static function paths($j, string $pre = '', int $depth = 0): array
    {
        $o = [];
        if (is_array($j) && $depth < 5) foreach (array_slice($j, 0, array_is_list($j) ? 1 : 40, true) as $k => $v) {
            if (is_array($v)) $o += [$pre . $k => array_is_list($v) ? '[' . count($v) . ' ta]' : '{...}'] + self::paths($v, "$pre$k.", $depth + 1);
            else $o[$pre . $k] = cut(self::str($v), 40);
        }
        return $o;
    }

    /** @return array<string,array{id:string,name:string,cost:float,price:int,min:int,max:int}>|null */
    public static function catalog(array $p): ?array
    {
        $cfg = json_decode($p['config'], true); $c = $cfg['list'] ?? [];
        [$code, $j] = self::probe($p, 'list');
        $items = ($c['items_path'] ?? '') === '' ? $j : self::path($j, $c['items_path']);
        if ($code < 200 || $code >= 300 || !is_array($items)) return null;
        $out = [];
        foreach ($items as $k => $it) {
            if (!is_array($it)) continue;
            // {"xizmat_id": {...}} ko'rinishidagi ro'yxatda ID kalitning o'zi bo'ladi
            $id = self::str(self::path($it, $c['id'] ?? 'id')) ?: (is_string($k) ? $k : ''); $cost = self::path($it, $c['price'] ?? 'price');
            if ($id === '' || !is_numeric($cost) || $cost <= 0) continue;
            $out[$id] = ['id' => $id, 'name' => cut(self::str(self::path($it, $c['name'] ?? 'name')) ?: $id, 200), 'cost' => (float)$cost,
                'price' => (int)ceil(round($cost * ($cfg['fx'] ?? 1) * (1 + ($cfg['markup'] ?? 0) / 100), 4)),
                'min' => (int)self::path($it, $c['min'] ?? ''), 'max' => (int)self::path($it, $c['max'] ?? '')];
        }
        return $out;
    }

    public static function import(array $p, array $it, int $cat): int
    {
        $id = (int)DB::val('SELECT id FROM services WHERE provider_id=? AND ref=?', [$p['id'], $it['id']]);
        if ($id) { DB::run('UPDATE services SET price=? WHERE id=? AND auto_price=1', [$it['price'], $id]); return $id; }
        return DB::insert('services', ['category_id' => $cat, 'title' => $it['name'], 'price' => $it['price'], 'qty' => $it['max'] > 1 ? 1 : 0, 'min_qty' => max(1, $it['min']), 'max_qty' => max(1, $it['max']),
            'target' => 'text', 'fulfil' => 'api', 'provider_id' => $p['id'], 'ref' => $it['id'], 'auto_price' => 1]);
    }

    /** Narxlarni API bilan tenglashtiradi, API'dan yo'qolgan xizmatlarni o'chirib qo'yadi. null = katalog olinmadi. */
    public static function sync(array $p): ?int
    {
        if (empty(json_decode($p['config'], true)['list']['url']) || !($l = self::catalog($p))) return null;
        $n = 0;
        foreach (DB::all('SELECT id,ref,title,active FROM services WHERE provider_id=? AND auto_price=1', [$p['id']]) as $s) {
            if (isset($l[$s['ref']])) $n += DB::run('UPDATE services SET price=? WHERE id=? AND price<>?', [$l[$s['ref']]['price'], $s['id'], $l[$s['ref']]['price']]);
            elseif ($s['active']) { DB::run('UPDATE services SET active=0 WHERE id=?', [$s['id']]); Tg::admins('⚠️ «' . e($s['title']) . "» API'da topilmadi, o'chirib qo'yildi."); }
        }
        return $n;
    }

    public static function balance(array $p): string
    {
        $c = json_decode($p['config'], true)['balance'] ?? [];
        if (empty($c['url'])) return 'balance.url kiritilmagan';
        [$code, $j] = self::http($c, self::vars($p));
        $v = self::str(self::path($j, $c['path'] ?? ''));
        return $v !== '' && $code >= 200 && $code < 300 ? "✅ Balans: $v" : "❌ HTTP $code: " . cut(self::str($j), 300);
    }
}
