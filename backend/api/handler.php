<?php
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Habit\Config\Env;
use Habit\Services\ApiException;
use Habit\Services\Request;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (!ini_get('zlib.output_compression') && str_contains($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip')) {
    ob_start('ob_gzhandler');
}

try {
    $router = require __DIR__ . '/routes.php';
    $result = $router->dispatch(Request::capture());
    if ($result === null) {
        http_response_code(204);
    } else {
        echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
} catch (ApiException $e) {
    http_response_code($e->status);
    echo json_encode(
        ['error' => ['code' => $e->errorCode, 'message' => $e->getMessage(), 'fields' => (object) $e->fields]],
        JSON_UNESCAPED_UNICODE,
    );
} catch (Throwable $e) {
    error_log('[HABIT] ' . $e);
    http_response_code(500);
    $message = Env::isDev() ? $e->getMessage() : 'Serverda xatolik yuz berdi. Birozdan so‘ng qayta urinib ko‘ring.';
    echo json_encode(['error' => ['code' => 'server_error', 'message' => $message, 'fields' => (object) []]], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}
