import { describe, expect, it, vi } from 'vitest';
import type { UseFormSetError } from 'react-hook-form';
import { ApiError, applyLaravelValidationErrors, isValidationError } from './errors';

interface SampleForm {
  plate: string;
  capacityKg: number;
  endpointUrl: string;
  customTarget: string;
}

describe('Laravel validation error helpers', () => {
  it('identifies 422 ApiError instances with non-empty errors via isValidationError', () => {
    const validationErr = new ApiError('Validation failed', 422, 'VALIDATION_ERROR', {
      plate: ['The plate has already been taken.'],
    });
    const empty422 = new ApiError('Conflict', 422, 'DOMAIN_CONFLICT', {});
    const server500 = new ApiError('Internal error', 500, 'INTERNAL_ERROR', {
      plate: ['ignored'],
    });

    expect(isValidationError(validationErr)).toBe(true);
    expect(isValidationError(empty422)).toBe(false);
    expect(isValidationError(server500)).toBe(false);
    expect(isValidationError(new Error('plain error'))).toBe(false);
  });

  it('maps snake_case Laravel 422 keys and explicit fieldMap overrides into react-hook-form setError', () => {
    const setError = vi.fn() as unknown as UseFormSetError<SampleForm>;
    const err = new ApiError('The given data was invalid.', 422, 'VALIDATION_ERROR', {
      plate: ['Plate must be unique.', 'Second message ignored'],
      capacity_kg: ['Must be at least 1000 kg.'],
      endpoint_url: ['Must be a valid https URL.'],
      raw_backend_key: ['Custom mapped error.'],
    });

    const applied = applyLaravelValidationErrors<SampleForm>(err, setError, {
      raw_backend_key: 'customTarget',
    });

    expect(applied).toBe(true);
    expect(setError).toHaveBeenCalledTimes(4);
    expect(setError).toHaveBeenCalledWith('plate', {
      type: 'server',
      message: 'Plate must be unique.',
    });
    expect(setError).toHaveBeenCalledWith('capacityKg', {
      type: 'server',
      message: 'Must be at least 1000 kg.',
    });
    expect(setError).toHaveBeenCalledWith('endpointUrl', {
      type: 'server',
      message: 'Must be a valid https URL.',
    });
    expect(setError).toHaveBeenCalledWith('customTarget', {
      type: 'server',
      message: 'Custom mapped error.',
    });
  });

  it('returns false and does not call setError for non-validation errors', () => {
    const setError = vi.fn() as unknown as UseFormSetError<SampleForm>;
    const unauthorized = new ApiError('Unauthenticated.', 401, 'UNAUTHENTICATED');

    expect(applyLaravelValidationErrors(unauthorized, setError)).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
