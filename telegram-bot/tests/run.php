<?php
// php tests/run.php            — SQLite (xotirada)
// TEST_DSN='mysql:host=...;dbname=x_test;charset=utf8mb4' TEST_USER=.. TEST_PASS=.. php tests/run.php  — bazani tozalaydi!
declare(strict_types=1);
$dsn = getenv('TEST_DSN') ?: 'sqlite::memory:';
if (str_starts_with($dsn, 'mysql') && !preg_match('/dbname=\w+_test\b/', $dsn)) exit("Baza nomi _test bilan tugashi shart\n");
$tmp = tempnam(sys_get_temp_dir(), 'cfg');
file_put_contents($tmp, '<?php return ' . var_export(['token' => '1:T', 'admin_ids' => [1], 'dsn' => $dsn, 'db_user' => getenv('TEST_USER') ?: null, 'db_pass' => getenv('TEST_PASS') ?: null], true) . ';');
define('BOT_CONFIG', $tmp);
require __DIR__ . '/../lib/boot.php';
unlink($tmp); ini_set('error_log', '/dev/null');
if (!DB::lite()) foreach (array_column(DB::pdo()->query('SHOW TABLES')->fetchAll(PDO::FETCH_NUM), 0) as $t) DB::pdo()->exec("DROP TABLE `$t`");
DB::migrate(); DB::migrate();

$log = []; $fail = []; $upd = 0; $bad = 0; $n = 0;
Tg::$mock = function (string $m, array $p) use (&$log, &$fail) {
    $log[] = [$m, $p];
    foreach ($p['reply_markup']['inline_keyboard'] ?? [] as $r) foreach ($r as $b) if (strlen($b['callback_data'] ?? '') > 64) throw new Exception('callback_data > 64: ' . $b['callback_data']);
    if (isset($p['text']) && ($p['parse_mode'] ?? '') === 'HTML' && !@(new DOMDocument)->loadXML('<r>' . str_replace(' expandable', '', $p['text']) . '</r>')) throw new Exception('HTML xato: ' . $p['text']);
    if (isset($fail[$m])) return $fail[$m] + ['ok' => false];
    $st = fn($e, $i) => ['emoji' => $e, 'custom_emoji_id' => $i];
    return ['ok' => true, 'result' => match ($m) {
        'getStickerSet' => ['sticker_type' => 'custom_emoji', 'stickers' => [$st('💎', '11'), $st('🛍', '12'), $st('⚙️', '13'), $st('👨', '14'), $st('💰', '15'), $st('✅', '16')]],
        'getForumTopicIconStickers' => [$st('🔥', '20'), $st('💎', '99')],
        'getMe' => ['id' => 777, 'username' => 'test_bot'], 'getMyStarBalance' => ['amount' => 5],
        'getAvailableGifts' => ['gifts' => [['id' => '5170233102089322756', 'star_count' => 15, 'sticker' => ['emoji' => '🧸']]]],
        'getChatMember' => ['status' => 'left'],
        'sendMessage' => ['message_id' => 5, 'entities' => str_contains($p['text'], 'tg-emoji') ? [['type' => 'custom_emoji']] : []],
        default => ['message_id' => 5]}];
};
function ok(string $t, bool $c): void { global $bad, $n; $n++; if (!$c) { $bad++; echo "XATO: $t\n"; } }
function from(int $u): array { return ['id' => $u, 'first_name' => "Ali <$u>", 'username' => "user$u"]; }
function msg(int $u, string $t, array $x = []): void { global $upd; Bot::handle(['update_id' => ++$upd, 'message' => $x + ['message_id' => 9, 'from' => from($u), 'chat' => ['id' => $u, 'type' => 'private'], 'text' => $t]]); }
function cb(int $u, string $d): void { global $upd; Bot::handle(['update_id' => ++$upd, 'callback_query' => ['id' => 'q', 'from' => from($u), 'data' => $d, 'message' => ['message_id' => 9, 'chat' => ['id' => $u, 'type' => 'private']]]]); }
function bal(int $u): int { return (int)DB::val('SELECT balance FROM users WHERE id=?', [$u]); }
function last(string $m = ''): array { global $log; foreach (array_reverse($log) as $l) if ($m === '' ? isset($l[1]['parse_mode']) : $l[0] === $m) return $l[1]; return []; }
function okbtn(int $u): string { return 'ok:' . json_decode((string)DB::val('SELECT data FROM users WHERE id=?', [$u]), true)['nonce']; }

// Start, menyu, referal
msg(1, '/start'); msg(2, '/start'); msg(3, '/start 2');
ok('admin tugmasi faqat adminda', count(last()['reply_markup']['keyboard']) === 5);
ok('referal', (int)DB::val('SELECT ref_by FROM users WHERE id=3') === 2);
foreach (["🛍 Xizmatlar", 'Hisobim', "💰 Hisob to'ldirish", 'Buyurtmalarim', 'Qoidalar', "☎️ Qo'llab-quvvatlash", 'Pul ishlash', 'Hamkorlik', '/balance', 'xyz'] as $t) msg(3, $t);

// Admin: har bir ekran xatosiz ochiladi
foreach (['home', 'stat', 'users', 'user:3', 'pays', 'ords', 'cats', 'cat:1', 'srv:1', 'srv:5', 'ful:1', 'tar:1', 'gifts:1', 'provs', 'methods', 'promos', 'chans', 'cast', 'emoji', 'set', 'ed:settings:0:text_start', 'ed:services:1:price'] as $s) cb(1, "a:$s");
cb(3, 'a:bal:3'); msg(3, '99999'); ok('oddiy odam admin amalini bajara olmaydi', bal(3) === 0);

// Balans
cb(1, 'a:bal:3'); msg(1, '10 000'); ok('admin balans qo\'shadi', bal(3) === 10000);
cb(1, 'a:bal:3'); msg(1, '-20000'); ok('manfiy balans bo\'lmaydi', bal(3) === 10000);

// Ombor
cb(1, 'a:tog:services:5'); ok('narxsiz yoqilmaydi', !DB::val('SELECT active FROM services WHERE id=5'));
cb(1, 'a:ed:services:5:price'); msg(1, '4000'); cb(1, 'a:stock:5'); msg(1, "KOD-A\nKOD-<B>"); cb(1, 'a:tog:services:5');
ok('yoqildi', (bool)DB::val('SELECT active FROM services WHERE id=5'));
foreach (['cats', 'cat:4', 'srv:5', 'buy:5'] as $c) cb(3, $c);
$b = okbtn(3); cb(3, $b); cb(3, $b);
ok('ikki bosishda bitta buyurtma', bal(3) === 6000 && (int)DB::val('SELECT COUNT(*) FROM orders') === 1);
ok('kod berildi', DB::val('SELECT result FROM orders WHERE id=1') === 'KOD-A');
cb(3, 'ord:1'); cb(2, 'ord:1');
cb(3, 'buy:5'); DB::run('UPDATE services SET price=5000 WHERE id=5'); cb(3, okbtn(3)); ok('narx o\'zgarsa sotilmaydi', bal(3) === 6000);
DB::run('UPDATE services SET price=1000 WHERE id=5');
cb(3, 'buy:5'); cb(3, okbtn(3)); cb(3, 'buy:5'); cb(3, okbtn(3)); ok('tugagan mahsulot uchun pul yechilmaydi', bal(3) === 5000);
ok('kam balans', Shop::buy(2, Shop::service(5), 1, '') === "Balansda mablag' yetarli emas");

// Qo'lda (Stars) + bekor
cb(1, 'a:ed:services:4:price'); msg(1, '10'); cb(1, 'a:tog:services:4');
cb(3, 'buy:4'); msg(3, '10'); msg(3, '100'); msg(3, 'x y'); msg(3, '@durov'); cb(3, okbtn(3)); ok('qo\'lda buyurtma', bal(3) === 4000);
$o = (int)DB::val('SELECT MAX(id) FROM orders'); cb(1, "a:cancel:$o"); cb(1, "a:cancel:$o"); ok('bir marta qaytadi', bal(3) === 5000);
cb(3, 'buy:4'); msg(3, '100'); msg(3, '@durov'); cb(3, okbtn(3)); $o++; cb(1, "a:done:$o"); msg(1, '-'); ok('bajarildi', DB::val('SELECT status FROM orders WHERE id=?', [$o]) === 'done');
cb(1, "a:cancel:$o"); ok('yopilganiga pul qaytmaydi', bal(3) === 4000);

// Premium sovg'a
DB::run('UPDATE services SET price=1000, active=1 WHERE id=1');
cb(3, 'buy:1'); msg(3, '@yoq_odam'); msg(3, '@USER2'); cb(3, okbtn(3)); $g = last('giftPremiumSubscription');
ok('premium do\'stga', $g['user_id'] === 2 && $g['star_count'] === 1000 && bal(3) === 3000);
$fail['giftPremiumSubscription'] = ['error_code' => 400, 'description' => 'BALANCE_TOO_LOW'];
cb(3, 'buy:1'); cb(3, 'self'); cb(3, okbtn(3)); ok('rad etilsa pul qaytadi', bal(3) === 3000);
$fail['giftPremiumSubscription'] = ['network' => true];
cb(3, 'buy:1'); cb(3, 'self'); cb(3, okbtn(3)); ok('noaniq holat tekshiruvga', bal(3) === 2000 && DB::val('SELECT status FROM orders ORDER BY id DESC LIMIT 1') === 'review');
$fail = [];

// API
cb(1, 'a:newprov'); msg(1, 'Test API'); msg(1, 'http://yomon'); msg(1, 'https://api.test/order'); cb(1, 'a:ed:providers:1:api_key'); msg(1, 'KALIT');
cb(1, 'a:ed:providers:1:config'); ok('kalit ko\'rinmaydi', !str_contains(last()['text'], 'KALIT'));
$c = Provider::template('https://api.test/order'); $c['order']['id_path'] = 'data.id'; $c['status']['url'] = 'https://api.test/s/{external_id}'; $c['status']['result_path'] = 'code'; $c['balance']['url'] = 'https://api.test/b';
msg(1, '{buzuq'); msg(1, json_encode($c));
cb(1, 'a:setful:4:api'); cb(1, 'a:setprov:4:1'); cb(1, 'a:ed:services:4:ref'); msg(1, 'stars'); cb(1, 'a:srv:4'); cb(1, 'a:prov:1');
$seen = []; $resp = [200, ['data' => ['id' => 55]]];
Provider::$mock = function (...$a) use (&$seen, &$resp) { $seen = $a; return $resp; };
$buy = function () { cb(3, 'buy:4'); msg(3, '50'); msg(3, '@durov'); cb(3, okbtn(3)); return DB::row('SELECT * FROM orders ORDER BY id DESC LIMIT 1'); };
$o = $buy(); ok('API so\'rovi', $o['status'] === 'processing' && $o['external_id'] === '55' && $seen[3]['quantity'] === 50 && $seen[3]['target'] === 'durov' && in_array('Authorization: Bearer KALIT', $seen[2], true));
$resp = [200, ['status' => 'pending']]; Shop::poll(); ok('kutmoqda', DB::val('SELECT status FROM orders WHERE id=?', [$o['id']]) === 'processing');
$resp = [200, ['status' => 'Completed', 'code' => 'NATIJA']]; Shop::poll(); $r = DB::row('SELECT * FROM orders WHERE id=?', [$o['id']]); ok('avto bajarildi', $r['status'] === 'done' && $r['result'] === 'NATIJA' && $seen[1] === 'https://api.test/s/55');
$b0 = bal(3); $resp = [422, ['message' => 'bad']]; $o = $buy(); ok('API 4xx: qaytadi', $o['status'] === 'canceled' && bal(3) === $b0);
$resp = [0, null]; $o = $buy(); ok('API uzilsa: tekshiruv', $o['status'] === 'review' && bal(3) === $b0 - 500);
$resp = [200, ['balance' => 12.5]]; cb(1, 'a:ptest:1'); ok('API balansi', str_contains(last()['text'], '12.5'));

// API: tugmali sozlash, katalog, ustama
foreach (['order', 'status', 'balance', 'list', 'main'] as $x) cb(1, "a:psec:1:$x");
$cf = fn() => json_decode(DB::val('SELECT config FROM providers WHERE id=1'), true);
cb(1, 'a:pf:1:order.type'); ok('format almashadi', $cf()['order']['type'] === 'form'); cb(1, 'a:pf:1:order.type');
cb(1, 'a:pf:1:order.instant'); ok('darhol', $cf()['order']['instant'] === true); cb(1, 'a:pf:1:order.instant');
cb(1, 'a:pf:1:order.body'); msg(1, "buzuq qator"); msg(1, "xizmat = {service}\nsoni = {quantity}\nkim: {target}"); ok('maydonlar', $cf()['order']['body'] === ['xizmat' => '{service}', 'soni' => '{quantity}', 'kim' => '{target}']);
cb(1, 'a:pauth:1'); cb(1, 'a:psetauth:1:api_key'); ok('kalit turi', $cf()['order']['body']['api_key'] === '{key}' && $cf()['order']['headers'] === []);
cb(1, 'a:pf:1:list.url'); msg(1, 'http://x'); msg(1, 'https://api.test/list'); cb(1, 'a:pf:1:list.items_path'); msg(1, 'data');
cb(1, 'a:pf:1:main.fx'); msg(1, '12 000'); cb(1, 'a:pf:1:main.markup'); msg(1, '25');
$resp = [200, ['data' => [['id' => 7, 'name' => 'ChatGPT <Plus>', 'price' => '1.5'], ['id' => 'k8', 'name' => 'Canva', 'price' => 2, 'min' => 1, 'max' => 5], ['id' => 9, 'name' => 'Narxsiz']]]];
cb(1, 'a:pprobe:1:list'); ok('sinash yo\'llarni ko\'rsatadi', str_contains(last()['text'], 'data.0.name') && $seen[1] === 'https://api.test/list?api_key=KALIT');
cb(1, 'a:pcat:1:0'); $im = last()['reply_markup']['inline_keyboard']; ok('katalog narxi', str_contains($im[0][0]['text'], '22 500'));
cb(1, $im[0][0]['callback_data']); cb(1, last()['reply_markup']['inline_keyboard'][3][0]['callback_data']);
$sv = DB::row("SELECT * FROM services WHERE ref='7'"); ok('import', $sv && $sv['price'] == 22500 && $sv['qty'] == 0 && !$sv['active'] && $sv['category_id'] == 4);
cb(1, 'a:pall:1'); cb(1, 'a:pgo:1:4'); cb(1, 'a:pgo:1:4'); ok('takror import yo\'q', DB::val('SELECT COUNT(*) FROM services WHERE auto_price=1') == 2);
DB::run("UPDATE services SET active=1 WHERE auto_price=1"); $resp = [200, ['data' => [['id' => 7, 'name' => 'x', 'price' => 2]]]]; cb(1, 'a:psync:1');
ok('narx yangilanadi, yo\'qolgani o\'chadi', DB::val("SELECT price FROM services WHERE ref='7'") == 30000 && !DB::val("SELECT active FROM services WHERE ref='k8'"));
$resp = [500, null]; cb(1, 'a:psync:1'); cb(1, 'a:pcat:1:0'); ok('API uzilsa xizmat o\'chmaydi', (bool)DB::val("SELECT active FROM services WHERE ref='7'"));

// Telefon va murojaat
cb(1, 'a:askphone'); msg(2, 'Hisobim'); ok('telefon so\'raladi', last()['reply_markup']['keyboard'][0][0]['request_contact'] === true);
msg(2, '', ['contact' => ['phone_number' => '1', 'user_id' => 3]]); ok('birovniki o\'tmaydi', !DB::val('SELECT phone FROM users WHERE id=2'));
msg(2, '', ['contact' => ['phone_number' => '+998', 'user_id' => 2]]); ok('raqam saqlandi', DB::val('SELECT phone FROM users WHERE id=2') === '+998'); cb(1, 'a:askphone');
msg(3, '📞 Murojaat'); msg(3, 'Savol'); ok('murojaat adminga', count(array_filter($log, fn($l) => $l[0] === 'copyMessage' && $l[1]['chat_id'] === 1 && $l[1]['from_chat_id'] === 3)) === 1);
cb(1, 'a:write:3'); msg(1, 'Javob'); ok('javob mijozga', last('copyMessage')['chat_id'] === 3);

// To'lovlar
DB::set('ref_percent', '10'); DB::set('stars_rate', '200');
cb(1, 'a:newmethod'); msg(1, '💳 Karta'); cb(1, 'a:ed:methods:1:details'); msg(1, '8600 & <test>'); cb(1, 'a:tog:methods:1');
$b0 = bal(3); $r0 = bal(2);
cb(3, 'topup'); cb(3, 'pm:1'); msg(3, '100'); msg(3, '20 000'); msg(3, 'matn'); msg(3, '', ['photo' => [[]]]); cb(1, 'a:payok:1'); cb(1, 'a:payok:1'); cb(1, 'a:payno:1');
ok('chek bir marta', bal(3) === $b0 + 20000 && bal(2) === $r0 + 2000);
cb(3, 'pm:stars'); msg(3, '10100'); ok('stars soni', last('sendInvoice')['prices'][0]['amount'] === 51);
$pc = ['id' => 'c', 'from' => from(3), 'currency' => 'XTR', 'total_amount' => 51, 'invoice_payload' => 'topup:2'];
Bot::handle(['update_id' => ++$upd, 'pre_checkout_query' => $pc]); ok('checkout', last('answerPreCheckoutQuery')['ok']);
Bot::handle(['update_id' => ++$upd, 'pre_checkout_query' => ['total_amount' => 1] + $pc]); ok('soxta summa rad', !last('answerPreCheckoutQuery')['ok']);
$sp = ['successful_payment' => ['currency' => 'XTR', 'total_amount' => 51, 'invoice_payload' => 'topup:2', 'telegram_payment_charge_id' => 'ch']];
msg(3, '', $sp); msg(3, '', $sp); ok('stars bir marta', bal(3) === $b0 + 30100);

// Promokod
cb(1, 'a:newpromo'); msg(1, 'yangi 500 1'); $b0 = bal(3); foreach ([3, 3, 2] as $u) { msg($u, '🎟 Promokod'); msg($u, 'Yangi'); } ok('promokod', bal(3) === $b0 + 500 && bal(2) === $r0 + 3010);

// Premium emoji
$fail['sendMessage'] = ['error_code' => 400, 'description' => 'no']; cb(1, 'a:emojitog'); ok('ruxsat bo\'lmasa yoqilmaydi', !Emoji::on()); $fail = [];
cb(1, 'a:emojitog'); ok('yoqildi', Emoji::on() && DB::val("SELECT eid FROM emojis WHERE ch='💎'") == '11');
ok('matn', Emoji::text('💎 a <code>💎</code> <a href="x💎">🛍</a> 👨‍💻 ⚙️') === '<tg-emoji emoji-id="11">💎</tg-emoji> a <code>💎</code> <a href="x💎"><tg-emoji emoji-id="12">🛍</tg-emoji></a> 👨‍💻 <tg-emoji emoji-id="13">⚙️</tg-emoji>');
msg(3, '/start'); $kb = last()['reply_markup']['keyboard'][0]; ok('tugma', $kb[0] === ['text' => 'Xizmatlar', 'icon_custom_emoji_id' => '12'] && $kb[1]['text'] === '🛒 Buyurtmalarim');
msg(3, 'Xizmatlar'); ok('emojisiz tugma ishlaydi', str_contains(last()['text'], "Bo'limni"));
$old = Tg::$mock; $sent = [];
Tg::$mock = function ($m, $p) use (&$sent) { $sent[] = $p; return str_contains(json_encode($p), 'emoji') ? ['ok' => false, 'error_code' => 400, 'description' => 'bad'] : ['ok' => true, 'result' => []]; };
Tg::send(3, '💎 <tg-emoji emoji-id="5">🔥</tg-emoji>', Tg::inline([[Tg::btn('💎 A', 'x')]])); ok('rad etilsa oddiy emoji', count($sent) === 2 && $sent[1]['text'] === '💎 🔥' && $sent[1]['reply_markup']['inline_keyboard'][0][0]['text'] === '💎 A');
Tg::$mock = $old;
cb(1, 'a:emojiadd'); msg(1, 'a 🦄', ['entities' => [['type' => 'custom_emoji', 'offset' => 2, 'length' => 2, 'custom_emoji_id' => '77']]]); Emoji::load(); ok('o\'z emojisi saqlanadi', DB::val("SELECT eid FROM emojis WHERE ch='🦄'") == '77');
cb(1, 'a:emojitog'); msg(3, '/start'); ok('o\'chirilsa oddiy', !str_contains(json_encode(last()), 'emoji'));
ok('entities→HTML', Tg::html(['text' => '🔥 a<b', 'entities' => [['type' => 'bold', 'offset' => 0, 'length' => 6], ['type' => 'italic', 'offset' => 0, 'length' => 6], ['type' => 'code', 'offset' => 3, 'length' => 1]]]) === '<b><i>🔥 <code>a</code>&lt;b</i></b>');

// O'rnatishdagi admin havolasi
DB::set('admin_code', str_repeat('a', 32)); msg(3, '/start admin_' . str_repeat('b', 32)); ok('xato kod', !is_admin(3));
msg(3, '/start admin_' . str_repeat('a', 32)); msg(2, '/start admin_' . str_repeat('a', 32)); ok('havola bir martalik', is_admin(3) && !is_admin(2)); DB::set('admins', '');

// Kanal, blok, ommaviy xabar, takroriy update
DB::insert('channels', ['chat_id' => '-1001', 'title' => 'K', 'url' => 'https://t.me/k']); msg(2, '/start'); ok('obuna so\'raladi', str_contains(last()['text'], 'obuna'));
DB::run('DELETE FROM channels'); cb(1, 'a:ban:2'); msg(2, '/start'); ok('blok', str_contains(last()['text'], 'bloklangan')); cb(1, 'a:ban:2');
cb(1, 'a:cast'); msg(1, 'Salom'); cb(1, 'a:castgo'); cb(1, 'a:castgo'); Bot::broadcast(time() + 5); ok('xabar 3 kishiga', DB::row('SELECT sent,status FROM broadcasts')['sent'] == 3 && DB::val('SELECT COUNT(*) FROM broadcasts') == 1);
$k = count($log); $upd--; msg(3, '/start'); ok('takroriy update', count($log) === $k);
echo "\n" . ($bad ? "$bad ta xato ($n dan)\n" : "Hammasi o'tdi: $n ta tekshiruv\n"); exit($bad ? 1 : 0);
