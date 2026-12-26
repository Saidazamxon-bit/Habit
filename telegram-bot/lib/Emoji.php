<?php
declare(strict_types=1);

/** Oddiy emojilarni avtomatik premium (custom) emojiga aylantiradi. */
final class Emoji
{
    private static ?array $map = null;
    private static string $re = '';

    public static function on(): bool { return DB::get('premium') === '1'; }
    public static function reset(): void { self::$map = null; }
    private static function norm(string $s): string { return str_replace("\u{FE0F}", '', $s); }

    private static function map(): array
    {
        if (self::$map === null) {
            self::$map = array_column(DB::all('SELECT ch,eid FROM emojis'), 'eid', 'ch');
            $keys = array_map('strval', array_keys(self::$map));
            usort($keys, fn($a, $b) => strlen($b) <=> strlen($a));
            $alts = array_map(fn($k) => implode('', array_map(fn($c) => preg_quote($c, '~') . '\x{FE0F}?+', mb_str_split($k))), $keys);
            // Murakkab emojining (👨‍💻) bir bo'lagini almashtirib qo'ymaslik uchun chegaralar
            self::$re = '(?<!\x{200D})(?:' . implode('|', $alts) . ')(?![\x{200D}\x{1F3FB}-\x{1F3FF}\x{20E3}])';
        }
        return self::$map;
    }

    public static function text(string $html): string
    {
        $map = self::map();
        if (!$map) return $html;
        // <code>, <pre>, tayyor <tg-emoji> va teglarning ichiga tegilmaydi
        return preg_replace_callback('~<(code|pre|tg-emoji)\b.*?</\1>(*SKIP)(*F)|<[^>]*>(*SKIP)(*F)|' . self::$re . '~su',
            fn($m) => '<tg-emoji emoji-id="' . $map[self::norm($m[0])] . '">' . $m[0] . '</tg-emoji>', $html) ?? $html;
    }

    public static function rich(array $p): array
    {
        $map = self::map();
        foreach (['text', 'caption'] as $k) if (isset($p[$k]) && ($p['parse_mode'] ?? '') === 'HTML') $p[$k] = self::text($p[$k]);
        if (!$map) return $p;
        foreach (['inline_keyboard', 'keyboard'] as $k) foreach ($p['reply_markup'][$k] ?? [] as $i => $row) foreach ($row as $j => $b) {
            if (preg_match('~^(' . self::$re . ')\s*(\S.*)$~su', $b['text'], $m)) {
                $p['reply_markup'][$k][$i][$j]['icon_custom_emoji_id'] = (string)$map[self::norm($m[1])];
                $p['reply_markup'][$k][$i][$j]['text'] = $m[2];
            }
        }
        return $p;
    }
    public static function plain(array $p): array
    {
        foreach (['text', 'caption'] as $k) if (isset($p[$k])) $p[$k] = preg_replace('~</?tg-emoji[^>]*>~', '', $p[$k]);
        return $p;
    }

    /** Emoji ID'larni Telegram'dan o'zi yig'adi. Topilgan jami sonni qaytaradi. */
    public static function load(): int
    {
        $lists = [];
        foreach (array_filter(array_map('trim', explode(',', DB::get('packs')))) as $name) {
            $r = Tg::raw('getStickerSet', ['name' => $name]);
            if ($r['ok'] && ($r['result']['sticker_type'] ?? '') === 'custom_emoji') $lists[] = $r['result']['stickers'];
        }
        $r = Tg::raw('getForumTopicIconStickers');
        if ($r['ok']) $lists[] = $r['result'];
        $new = [];
        foreach ($lists as $l) foreach ($l as $s) {
            if (empty($s['custom_emoji_id']) || empty($s['emoji']) || !empty($s['needs_repainting'])) continue;
            $new[self::norm($s['emoji'])] ??= $s['custom_emoji_id'];
        }
        if ($new) DB::tx(function () use ($new) {
            DB::run('DELETE FROM emojis WHERE manual=0');
            foreach ($new as $ch => $id) DB::insert('emojis', ['ch' => (string)$ch, 'eid' => $id], true);
        });
        self::reset();
        return (int)DB::val('SELECT COUNT(*) FROM emojis');
    }

    /** Admin yuborgan xabardagi premium emojilarni eslab qoladi. */
    public static function learn(array $m): int
    {
        $u = mb_convert_encoding((string)($m['text'] ?? $m['caption'] ?? ''), 'UTF-16LE', 'UTF-8'); $n = 0;
        foreach ($m['entities'] ?? $m['caption_entities'] ?? [] as $en) if ($en['type'] === 'custom_emoji') {
            $ch = self::norm(mb_convert_encoding(substr($u, $en['offset'] * 2, $en['length'] * 2), 'UTF-8', 'UTF-16LE'));
            DB::run('REPLACE INTO emojis (ch,eid,manual) VALUES (?,?,1)', [$ch, $en['custom_emoji_id']]); $n++;
        }
        self::reset();
        return $n;
    }

    /** Yoqish: ID'larni yig'adi, sinov xabari yuboradi. Muvaffaqiyatli bo'lsa null, aks holda sabab. */
    public static function enable(int $chat): ?string
    {
        if (!self::load()) return "Emoji to'plamlari yuklanmadi. Birozdan keyin qayta urinib ko'ring.";
        $r = Tg::raw('sendMessage', ['chat_id' => $chat, 'parse_mode' => 'HTML', 'text' => self::text('💎 🔥 ⭐️ Premium emoji sinovi')]);
        $types = array_column($r['result']['entities'] ?? [], 'type');
        if (!$r['ok'] || !in_array('custom_emoji', $types, true))
            return "Telegram bu botga premium emoji ishlatishga ruxsat bermadi. Botni @BotFather'da yaratgan akkauntda Telegram Premium bo'lishi kerak. Hozircha oddiy emojilar turadi.";
        DB::set('premium', '1');
        return null;
    }
}
