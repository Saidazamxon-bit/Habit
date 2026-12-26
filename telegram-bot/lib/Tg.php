<?php
declare(strict_types=1);

final class Tg
{
    /** @var callable|null testlar uchun */
    public static $mock = null;

    /** Javob massivi; tarmoq uzilsa ['ok'=>false,'network'=>true]. */
    public static function raw(string $method, array $p = []): array
    {
        if (self::$mock) return (self::$mock)($method, $p);
        for ($try = 0; ; $try++) {
            $ch = curl_init((defined('TG_API') ? TG_API : 'https://api.telegram.org') . '/bot' . cfg('token') . '/' . $method);
            curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 25,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_POSTFIELDS => json_encode($p ?: new stdClass, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)]);
            $r = curl_exec($ch); $err = curl_error($ch); curl_close($ch);
            $j = is_string($r) ? json_decode($r, true) : null;
            if (!is_array($j)) { log_err("tg $method: tarmoq xatosi $err"); return ['ok' => false, 'network' => true, 'description' => 'Telegram javob bermadi']; }
            if (($j['error_code'] ?? 0) === 429 && $try < 1 && ($w = (int)($j['parameters']['retry_after'] ?? 99)) <= 5) { sleep($w); continue; }
            return $j;
        }
    }

    /** Xabar yuborish/tahrirlash: premium emoji yoqilgan bo'lsa qo'shadi, Telegram rad etsa oddiysini yuboradi. */
    public static function call(string $method, array $p): array
    {
        $plain = Emoji::plain($p);
        if (Emoji::on()) {
            $rich = Emoji::rich($p);
            if ($rich !== $plain) {
                $r = self::raw($method, $rich);
                if ($r['ok'] || ($r['error_code'] ?? 0) !== 400 || str_contains($r['description'] ?? '', 'not modified')) return $r;
            }
        }
        $r = self::raw($method, $plain);
        if (!$r['ok'] && !in_array($r['error_code'] ?? 0, [403], true) && !str_contains($r['description'] ?? '', 'not modified')) log_err("tg $method: " . ($r['description'] ?? '?'));
        return $r;
    }

    public static function send(int $chat, string $text, ?array $kb = null, array $extra = []): array
    {
        $p = ['chat_id' => $chat, 'text' => $text, 'parse_mode' => 'HTML', 'link_preview_options' => ['is_disabled' => true]] + $extra;
        if ($kb !== null) $p['reply_markup'] = $kb;
        return self::call('sendMessage', $p);
    }
    /** Tugma bosilgan xabarni tahrirlaydi, bo'lmasa yangisini yuboradi. */
    public static function edit(int $chat, ?int $mid, string $text, ?array $kb = null): array
    {
        if ($mid) {
            $p = ['chat_id' => $chat, 'message_id' => $mid, 'text' => $text, 'parse_mode' => 'HTML', 'link_preview_options' => ['is_disabled' => true]];
            if ($kb !== null) $p['reply_markup'] = $kb;
            $r = self::call('editMessageText', $p);
            if ($r['ok'] || str_contains($r['description'] ?? '', 'not modified')) return $r;
        }
        return self::send($chat, $text, $kb);
    }
    public static function answer(string $id, string $text = '', bool $alert = false): void
    {
        self::raw('answerCallbackQuery', ['callback_query_id' => $id, 'text' => cut($text, 190), 'show_alert' => $alert]);
    }
    public static function admins(string $text, ?array $kb = null): void
    {
        foreach (admin_ids() as $a) self::send((int)$a, $text, $kb);
    }
    public static function btn(string $text, string $data, string $style = ''): array
    {
        $b = str_starts_with($data, 'https://') ? ['text' => $text, 'url' => $data] : ['text' => $text, 'callback_data' => $data];
        return $style ? $b + ['style' => $style] : $b;
    }
    public static function inline(array $rows): array { return ['inline_keyboard' => array_values($rows)]; }

    /** Admin yozgan formatlangan xabarni (qalin, havola, premium emoji...) HTML qiladi. */
    public static function html(array $m): string
    {
        $text = (string)($m['text'] ?? $m['caption'] ?? '');
        $u = mb_convert_encoding($text, 'UTF-16LE', 'UTF-8');
        $open = $close = [];
        foreach ($m['entities'] ?? $m['caption_entities'] ?? [] as $en) {
            [$a, $b] = match ($en['type']) {
                'bold' => ['<b>', '</b>'], 'italic' => ['<i>', '</i>'], 'underline' => ['<u>', '</u>'], 'strikethrough' => ['<s>', '</s>'],
                'spoiler' => ['<tg-spoiler>', '</tg-spoiler>'], 'code' => ['<code>', '</code>'], 'pre' => ['<pre>', '</pre>'],
                'blockquote' => ['<blockquote>', '</blockquote>'], 'expandable_blockquote' => ['<blockquote expandable>', '</blockquote>'],
                'text_link' => ['<a href="' . e($en['url']) . '">', '</a>'],
                'custom_emoji' => ['<tg-emoji emoji-id="' . e($en['custom_emoji_id']) . '">', '</tg-emoji>'],
                default => ['', ''],
            };
            if ($a === '') continue;
            $s = $en['offset']; $t = $s + $en['length'];
            $open[$s][] = [$en['length'], $a]; $close[$t][] = [$en['length'], $b];
        }
        $points = array_unique(array_merge([0, intdiv(strlen($u), 2)], array_keys($open), array_keys($close)));
        sort($points);
        $out = '';
        foreach ($points as $i => $pt) {
            $c = $close[$pt] ?? []; usort($c, fn($x, $y) => $x[0] <=> $y[0]);
            // Bir xil oraliqdagi teglar teskari tartibda yopiladi
            $c = self::reverseTies($c);
            foreach ($c as $x) $out .= $x[1];
            $o = $open[$pt] ?? []; usort($o, fn($x, $y) => $y[0] <=> $x[0]);
            foreach ($o as $x) $out .= $x[1];
            if (isset($points[$i + 1])) $out .= e(mb_convert_encoding(substr($u, $pt * 2, ($points[$i + 1] - $pt) * 2), 'UTF-8', 'UTF-16LE'));
        }
        return $out;
    }
    private static function reverseTies(array $c): array
    {
        $g = [];
        foreach ($c as $x) $g[$x[0]][] = $x;
        return $g ? array_merge(...array_map('array_reverse', array_values($g))) : [];
    }
}
