<?php
declare(strict_types=1);

namespace Habit\Services;

final class Router
{
    /** @var list<array{string,string,callable,bool}> */
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler, bool $auth = true): void
    {
        $regex = '#^' . preg_replace('/\{(\w+)\}/', '(?P<$1>[^/]+)', $pattern) . '$#';
        $this->routes[] = [$method, $regex, $handler, $auth];
    }

    /** @return array<mixed>|null null => 204 */
    public function dispatch(Request $req): ?array
    {
        $pathExists = false;
        foreach ($this->routes as [$method, $regex, $handler, $auth]) {
            if (!preg_match($regex, $req->path, $m)) {
                continue;
            }
            $pathExists = true;
            if ($method !== $req->method) {
                continue;
            }
            $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
            return $handler($req, $auth ? Auth::requireUser() : null, $params);
        }
        throw $pathExists
            ? new ApiException(405, 'method_not_allowed', 'Bu amal qo‘llab-quvvatlanmaydi.')
            : ApiException::notFound('Manzil topilmadi.');
    }
}
