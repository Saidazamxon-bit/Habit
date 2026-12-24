<?php
declare(strict_types=1);

namespace Habit\Config;

use PDO;
use PDOStatement;

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                Env::get('DB_HOST', 'localhost'),
                Env::get('DB_PORT', '3306'),
                Env::get('DB_NAME', 'habit'),
            );
            self::$pdo = new PDO($dsn, Env::get('DB_USER'), Env::get('DB_PASSWORD'), self::tls() + [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
            // All DATETIME columns hold UTC, whatever the server default is.
            self::$pdo->exec("SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE'");
        }
        return self::$pdo;
    }

    /** DB_SSL=true: encrypted, certificate-checked connection for a MySQL server reached over the internet. */
    private static function tls(): array
    {
        if (Env::get('DB_SSL') !== 'true') {
            return [];
        }
        $known = ['/etc/pki/tls/certs/ca-bundle.crt', '/etc/ssl/certs/ca-certificates.crt', '/etc/ssl/cert.pem'];
        foreach (array_filter([Env::get('DB_SSL_CA'), ...$known]) as $ca) {
            if (is_readable($ca)) {
                // PHP 8.4 moved these constants; the old names are deprecated since 8.5.
                return class_exists(\Pdo\Mysql::class)
                    ? [\Pdo\Mysql::ATTR_SSL_CA => $ca, \Pdo\Mysql::ATTR_SSL_VERIFY_SERVER_CERT => true]
                    : [PDO::MYSQL_ATTR_SSL_CA => $ca, PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT => true];
            }
        }
        throw new \RuntimeException('DB_SSL: CA certificate file not found; set DB_SSL_CA.');
    }

    /** @param array<int|string,mixed> $params */
    public static function run(string $sql, array $params = []): PDOStatement
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st;
    }

    /** @template T @param callable():T $fn @return T */
    public static function transaction(callable $fn): mixed
    {
        $pdo = self::pdo();
        $pdo->beginTransaction();
        try {
            $result = $fn();
            $pdo->commit();
            return $result;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
