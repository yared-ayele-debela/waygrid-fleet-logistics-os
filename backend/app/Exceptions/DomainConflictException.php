<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Thrown when a business invariant is violated (e.g. bay occupied,
 * weight overload, driver license expired, or schedule double-booking).
 */
class DomainConflictException extends RuntimeException
{
    /**
     * @param  array<string, array<int, string>>  $errors
     */
    public function __construct(
        string $message,
        public readonly array $errors = [],
        public readonly int $statusCode = 422,
        public readonly string $errorCode = 'BUSINESS_RULE_VIOLATION',
    ) {
        parent::__construct($message);
    }
}
