<?php
// Bu faylni config.php deb nusxalang va to'ldiring.
return [
    'token'     => '123456:BOT_TOKEN',          // @BotFather bergan token
    'admin_ids' => [123456789],                 // Telegram ID'ingiz (@userinfobot ko'rsatadi)

    // MySQL (hosting panelida baza yarating)
    'dsn'       => 'mysql:host=localhost;dbname=BAZA_NOMI;charset=utf8mb4',
    'db_user'   => 'BAZA_FOYDALANUVCHI',
    'db_pass'   => 'BAZA_PAROL',
    // MySQL bo'lmasa: 'dsn' => 'sqlite:' . __DIR__ . '/data/bot.sqlite',

    'timezone'  => 'Asia/Tashkent',
];
