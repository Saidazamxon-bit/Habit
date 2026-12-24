<?php
declare(strict_types=1);

// Veb-ildizdagi yagona PHP fayl. Backend kodini quyidagi joylardan qidiradi:
//   1) veb-ildizdan tashqarida  — public_html yonida  (tavsiya etiladi)
//   2) veb-ildiz ichida         — public_html/habit-backend (.htaccess bilan yopilgan)
//   3) repozitoriyning o'zida   — ishlab chiqish uchun
foreach ([dirname(__DIR__, 2) . '/habit-backend', dirname(__DIR__) . '/habit-backend', dirname(__DIR__)] as $dir) {
    if (is_file($dir . '/api/handler.php')) {
        require $dir . '/api/handler.php';
        return;
    }
}
http_response_code(500);
header('Content-Type: application/json; charset=utf-8');
echo '{"error":{"code":"backend_missing","message":"habit-backend papkasi topilmadi."}}';
