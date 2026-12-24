<?php
declare(strict_types=1);

if (PHP_VERSION_ID < 80200) {
    http_response_code(500);
    exit('HABIT requires PHP 8.2+');
}

spl_autoload_register(static function (string $class): void {
    // Habit\Controllers\AuthController -> controllers/AuthController.php
    if (!str_starts_with($class, 'Habit\\')) {
        return;
    }
    $parts = explode('\\', substr($class, 6));
    $name = array_pop($parts);
    $dir = strtolower(implode('/', $parts));
    $file = __DIR__ . '/' . ($dir !== '' ? $dir . '/' : '') . $name . '.php';
    if (is_file($file)) {
        require $file;
    }
});

date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');
