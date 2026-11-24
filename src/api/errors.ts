import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

export type LaravelValidationErrors = Record<string, string[]>;

export class ApiError extends Error {
  status: number;
  code: string;
  errors: LaravelValidationErrors;

  constructor(
    message: string,
    status = 500,
    code = 'INTERNAL_ERROR',
    errors: LaravelValidationErrors = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function isValidationError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 422 && Object.keys(error.errors).length > 0;
}

function snakeToCamel(key: string): string {
  return key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
}

/**
 * Maps Laravel 422 `{ message, errors: { field_name: ['...'] } }` payloads
 * directly into react-hook-form's `setError`.
 *
 * Optionally accepts a `fieldMap` to translate backend field keys (e.g. `capacity_kg`)
 * to frontend form field names (e.g. `capacityKg`).
 */
export function applyLaravelValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  fieldMap: Record<string, Path<TFieldValues>> = {},
): boolean {
  if (!isValidationError(error)) {
    return false;
  }

  let applied = false;
  for (const [rawField, messages] of Object.entries(error.errors)) {
    const firstMessage = messages?.[0];
    if (!firstMessage) continue;

    const mappedField =
      fieldMap[rawField] ??
      (snakeToCamel(rawField) as Path<TFieldValues>);

    setError(mappedField, {
      type: 'server',
      message: firstMessage,
    });
    applied = true;
  }

  return applied;
}
