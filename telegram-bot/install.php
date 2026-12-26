<?php
// O'rnatish sahifasi. Eski PHP'da ham ochilib, sababini ayta olishi uchun sodda sintaksisda yozilgan.
$dir = __DIR__; $err = ''; $done = null;
$h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); };
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
$need = array();
if (PHP_VERSION_ID < 80000) $need[] = 'PHP 8.0 yoki yangirog\'i kerak (hozir ' . PHP_VERSION . '). Hosting panelida PHP versiyasini almashtiring.';
foreach (array('curl', 'mbstring', 'pdo') as $x) if (!extension_loaded($x)) $need[] = "PHP'da $x yoqilmagan. Hosting panelida yoqing.";
if (!is_writable($dir) || !is_writable("$dir/data")) $need[] = "Papkaga yozib bo'lmayapti. Bot papkasi va data papkasiga 755 (yoki 775) huquq bering.";
if (!$https) $need[] = "Sayt https:// bilan ochilishi kerak. Hosting panelida bepul SSL yoqing va sahifani https:// bilan oching.";
$lite = extension_loaded('pdo_sqlite'); $my = extension_loaded('pdo_mysql');
if (!$lite && !$my) $need[] = "PHP'da pdo_sqlite yoki pdo_mysql yoqilmagan.";
$locked = is_file("$dir/config.php");
$v = function ($k, $d = '') { return isset($_POST[$k]) && is_string($_POST[$k]) ? trim($_POST[$k]) : $d; };

if (!$locked && !$need && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $type = $v('db') === 'mysql' ? 'mysql' : 'sqlite';
    $cfg = array('token' => $v('token'), 'admin_ids' => array(), 'timezone' => 'Asia/Tashkent');
    if ($type === 'mysql') $cfg += array('dsn' => 'mysql:host=' . preg_replace('/[^\w.:-]/', '', $v('host', 'localhost')) . ';dbname=' . preg_replace('/[^\w-]/', '', $v('name')) . ';charset=utf8mb4', 'db_user' => $v('user'), 'db_pass' => isset($_POST['pass']) ? (string)$_POST['pass'] : '');
    // Nomi tasodifiy: .htaccess ishlamaydigan serverda ham topib bo'lmaydi
    else $cfg += array('dsn' => "sqlite:$dir/data/bot-" . bin2hex(random_bytes(12)) . '.sqlite');
    if (!preg_match('/^\d{5,}:[\w-]{30,}$/', $cfg['token'])) $err = "Token noto'g'ri. Uni @BotFather'dan to'liq nusxalang.";
    else {
        define('BOT_CONFIG', "$dir/data/setup-" . bin2hex(random_bytes(8)) . '.php');
        file_put_contents(BOT_CONFIG, "<?php\nreturn " . var_export($cfg, true) . ";\n");
        try {
            require "$dir/lib/boot.php";
            $me = Tg::raw('getMe');
            if (!$me['ok']) $err = !empty($me['network']) ? "Hosting Telegram'ga ulana olmayapti. Hosting yordamiga api.telegram.org ochiqligini so'rab yozing." : "Telegram bu tokenni qabul qilmadi. @BotFather'dan qayta nusxalang.";
            else {
                try { DB::migrate(); } catch (Throwable $t) { $err = $type === 'mysql' ? "MySQL bazaga ulanib bo'lmadi. Baza nomi, foydalanuvchi va parolni tekshiring." : "Baza yaratilmadi. data papkasiga yozish huquqini tekshiring."; }
                if (!$err) {
                    $base = 'https://' . preg_replace('/[^\w.:-]/', '', $_SERVER['HTTP_HOST']) . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
                    $r = Tg::raw('setWebhook', array('url' => "$base/index.php", 'secret_token' => webhook_secret(), 'allowed_updates' => array('message', 'callback_query', 'pre_checkout_query'), 'max_connections' => 20));
                    if (!$r['ok']) $err = "Telegram saytingizga ulana olmadi: " . (isset($r['description']) ? $r['description'] : '');
                    else {
                        $code = bin2hex(random_bytes(16)); $bot = $me['result']['username'];
                        DB::set('bot_username', $bot); DB::set('admin_code', $code);
                        if ($v('shop') !== '') DB::set('shop_name', cut($v('shop'), 100));
                        if (!rename(BOT_CONFIG, "$dir/config.php")) $err = "config.php yozilmadi. Papka huquqini tekshiring.";
                        else {
                            $done = array('link' => "https://t.me/$bot?start=admin_$code", 'cli' => "php $dir/cron.php", 'url' => "$base/cron.php?key=" . substr(hash_hmac('sha256', 'cron', $cfg['token']), 0, 32));
                            $gone = @unlink(__FILE__);
                        }
                    }
                }
            }
        } catch (Throwable $t) { $err = $err ? $err : "Kutilmagan xato. data/error.log faylini ko'ring."; error_log((string)$t); }
        if (is_file(BOT_CONFIG)) unlink(BOT_CONFIG);
    }
}
header('Content-Type: text/html; charset=utf-8'); header('X-Robots-Tag: noindex'); header('Referrer-Policy: no-referrer'); header('Cache-Control: no-store');
?><!DOCTYPE html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Botni o'rnatish</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f5f8;color:#17212b;font:16px/1.5 system-ui,sans-serif}main{max-width:460px;margin:0 auto;padding:32px 16px}
h1{font-size:26px;margin:0 0 20px}label{display:block;font-weight:600;margin:18px 0 6px}small{display:block;color:#5b6875;margin-top:5px}
input[type=text],input[type=password]{width:100%;padding:12px;border:1px solid #b9c3cd;border-radius:8px;font:inherit;background:#fff;color:inherit}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #7cc0f5;outline-offset:1px}
.r{display:flex;gap:10px;align-items:flex-start;font-weight:400;margin:8px 0}.r input{margin-top:5px}
button,.go{display:block;width:100%;margin-top:26px;padding:14px;border:0;border-radius:8px;background:#1677b8;color:#fff;font:600 17px system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}
.e{background:#fde8e7;color:#8c1d18;padding:12px 14px;border-radius:8px;margin:0 0 12px}code{display:block;background:#e4e9ee;padding:10px;border-radius:6px;word-break:break-all;font-size:14px;margin:6px 0 14px}
#my{display:none}form:has([value=mysql]:checked) #my{display:block}
</style></head><body><main>
<?php if ($done): ?>
<h1>Bot ishga tushdi</h1>
<p>Endi pastdagi tugmani bosing va Telegram'da <b>Start</b> bosing. Shunda siz admin bo'lasiz.</p>
<p>Havola bir martalik, uni hech kimga bermang.</p>
<a class="go" href="<?= $h($done['link']) ?>">Admin bo'lish</a>
<h2 style="font-size:18px;margin-top:32px">Cron (tavsiya qilinadi)</h2>
<p>Bot cronsiz ham ishlaydi. Cron bo'lsa, API buyurtmalari va hammaga xabar tezroq bajariladi. Hosting panelida "Cron" bo'limiga har daqiqaga qo'shing:</p>
<code><?= $h($done['cli']) ?></code>
<p>Hosting faqat havola qabul qilsa:</p><code><?= $h($done['url']) ?></code>
<?php if (empty($gone)): ?><p class="e">install.php faylini hostingdan o'chiring.</p><?php endif ?>
<?php elseif ($locked): ?>
<h1>Bot allaqachon o'rnatilgan</h1><p>Qaytadan o'rnatish uchun hostingdan config.php faylini o'chiring. Aks holda install.php ni o'chirib qo'ying.</p>
<?php else: ?>
<h1>Botni o'rnatish</h1>
<?php foreach ($need as $n): ?><p class="e"><?= $h($n) ?></p><?php endforeach ?>
<?php if ($err): ?><p class="e" role="alert"><?= $h($err) ?></p><?php endif ?>
<?php if (!$need): $m = $v('db', $lite ? 'sqlite' : 'mysql') === 'mysql'; ?>
<form method="post" autocomplete="off">
<label for="t">Bot tokeni</label><input id="t" type="text" name="token" required value="<?= $h($v('token')) ?>" placeholder="123456789:AA..."><small>Telegram'da @BotFather'ga /newbot yozing, u token beradi.</small>
<label for="s">Do'kon nomi</label><input id="s" type="text" name="shop" value="<?= $h($v('shop')) ?>" placeholder="Mening do'konim">
<label>Ma'lumotlar qayerda saqlansin?</label>
<?php if ($lite): ?><label class="r"><input type="radio" name="db" value="sqlite"<?= $m ? '' : ' checked' ?>><span>Oddiy fayl<small>Hech narsa sozlash kerak emas.</small></span></label><?php endif ?>
<?php if ($my): ?><label class="r"><input type="radio" name="db" value="mysql"<?= $m ? ' checked' : '' ?>><span>MySQL<small>Mijoz ko'p bo'lsa. Bazani hosting panelida oldindan yarating.</small></span></label>
<div id="my"><label for="n">Baza nomi</label><input id="n" type="text" name="name" value="<?= $h($v('name')) ?>"><label for="u">Baza foydalanuvchisi</label><input id="u" type="text" name="user" value="<?= $h($v('user')) ?>"><label for="p">Baza paroli</label><input id="p" type="password" name="pass"><label for="o">Server</label><input id="o" type="text" name="host" value="<?= $h($v('host', 'localhost')) ?>"></div><?php endif ?>
<button>O'rnatish</button></form>
<?php endif; endif ?>
</main></body></html>
