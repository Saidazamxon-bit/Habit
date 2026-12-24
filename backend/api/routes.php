<?php
declare(strict_types=1);

use Habit\Controllers\AuthController;
use Habit\Controllers\DataController;
use Habit\Controllers\GoalController;
use Habit\Controllers\HabitController;
use Habit\Controllers\NotificationController;
use Habit\Services\Router;

$router = new Router();

$router->add('POST', '/auth/register', AuthController::register(...), false);
$router->add('POST', '/auth/login', AuthController::login(...), false);
$router->add('POST', '/auth/logout', AuthController::logout(...), false);
$router->add('GET', '/auth/me', AuthController::me(...));
$router->add('PUT', '/profile', AuthController::updateProfile(...));
$router->add('PUT', '/profile/password', AuthController::changePassword(...));

$router->add('GET', '/sync', DataController::sync(...));
$router->add('GET', '/backup', DataController::export(...));
$router->add('POST', '/backup', DataController::import(...));
$router->add('DELETE', '/data', DataController::reset(...));

$router->add('GET', '/habits', HabitController::index(...));
$router->add('PUT', '/habits/order', HabitController::reorder(...));
$router->add('PUT', '/habits/{id}', HabitController::put(...));
$router->add('DELETE', '/habits/{id}', HabitController::delete(...));
$router->add('PUT', '/habits/{id}/completions/{date}', HabitController::complete(...));

$router->add('GET', '/goals', GoalController::index(...));
$router->add('PUT', '/goals/{id}', GoalController::put(...));
$router->add('DELETE', '/goals/{id}', GoalController::delete(...));
$router->add('PUT', '/goal-tasks/{id}', GoalController::putTask(...));
$router->add('DELETE', '/goal-tasks/{id}', GoalController::deleteTask(...));

$router->add('GET', '/notifications/settings', NotificationController::settings(...));
$router->add('PUT', '/notifications/settings', NotificationController::putSettings(...));
$router->add('GET', '/push/key', NotificationController::publicKey(...), false);
$router->add('POST', '/push/subscriptions', NotificationController::subscribe(...));
$router->add('DELETE', '/push/subscriptions', NotificationController::unsubscribe(...));
$router->add('GET', '/cron', NotificationController::cron(...), false);
$router->add('POST', '/push/test', NotificationController::test(...));

return $router;
