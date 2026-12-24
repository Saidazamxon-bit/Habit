<?php
declare(strict_types=1);

namespace Habit\Services;

/** An error whose message is safe to show to the user (Uzbek). */
final class ApiException extends \RuntimeException
{
    /** @param array<string,string> $fields */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $fields = [],
    ) {
        parent::__construct($message);
    }

    public static function notFound(string $message = 'Ma’lumot topilmadi.'): self
    {
        return new self(404, 'not_found', $message);
    }

    public static function field(string $field, string $message): self
    {
        return new self(422, 'validation', $message, [$field => $message]);
    }
}
