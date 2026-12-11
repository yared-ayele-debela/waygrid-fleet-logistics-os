import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { queryClient } from '@/lib/queryClient';
import { useUIStore } from '@/stores/useUIStore';
import { ApiError, type LaravelValidationErrors } from './errors';

export { ApiError, applyLaravelValidationErrors, isValidationError } from './errors';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ??
  import.meta.env.VITE_API_BASE_URL ??
  'http://127.0.0.1:8000/api/v1';

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export interface LaravelEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
  links?: {
    first?: string | null;
    last?: string | null;
    prev?: string | null;
    next?: string | null;
  } | null;
}

export interface LaravelPaginationMeta {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: LaravelPaginationMeta;
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
}

export interface ListQueryParams {
  q?: string;
  sort?: string;
  page?: number;
  perPage?: number;
  filter?: Record<string, string | number | boolean | null | undefined>;
}

interface AuthCallbacks {
  getToken: () => string | null;
  onUnauthorized: () => void;
}

let authCallbacks: AuthCallbacks = {
  getToken: () => null,
  onUnauthorized: () => {},
};

export function registerAuthCallbacks(callbacks: AuthCallbacks): void {
  authCallbacks = callbacks;
}

function snakeToCamelKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function camelToSnakeKey(key: string): string {
  return key.replace(/([A-Z])/g, '_$1').toLowerCase();
}

export function toCamelCaseDeep<T = unknown>(input: unknown): T {
  if (Array.isArray(input)) {
    return input.map((item) => toCamelCaseDeep(item)) as T;
  }
  if (input !== null && typeof input === 'object' && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[snakeToCamelKey(k)] = toCamelCaseDeep(v);
    }
    return out as T;
  }
  return input as T;
}

export function toSnakeCaseDeep<T = unknown>(input: unknown): T {
  if (Array.isArray(input)) {
    return input.map((item) => toSnakeCaseDeep(item)) as T;
  }
  if (input !== null && typeof input === 'object' && !(input instanceof Date) && !(input instanceof FormData)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[camelToSnakeKey(k)] = toSnakeCaseDeep(v);
      }
    }
    return out as T;
  }
  return input as T;
}

/**
 * Formats list query parameters to match Laravel QueryFilter conventions:
 *   ?filter[status]=in_transit&sort=-created_at&page=1&per_page=15&q=search
 */
export function buildQueryParams(params: ListQueryParams = {}): Record<string, string | number> {
  const query: Record<string, string | number> = {};

  if (params.q && params.q.trim() !== '') {
    query.q = params.q.trim();
  }
  if (params.sort) {
    query.sort = params.sort;
  }
  if (params.page && params.page > 0) {
    query.page = params.page;
  }
  if (params.perPage && params.perPage > 0) {
    query.per_page = params.perPage;
  }

  if (params.filter) {
    for (const [key, value] of Object.entries(params.filter)) {
      if (value === undefined || value === null || value === '' || value === 'all') {
        continue;
      }
      query[`filter[${camelToSnakeKey(key)}]`] =
        typeof value === 'boolean' ? (value ? 'true' : 'false') : value;
    }
  }

  return query;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export const publicApiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

publicApiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; code?: string; errors?: LaravelValidationErrors }>) => {
    if (!error.response) {
      return Promise.reject(
        new ApiError(
          'Unable to connect to tracking server. Please verify your connection and retry.',
          0,
          'NETWORK_ERROR',
        ),
      );
    }
    const { status, data } = error.response;
    return Promise.reject(
      new ApiError(
        data?.message ?? error.message ?? 'Unable to load tracking information.',
        status,
        data?.code ?? `HTTP_${status}`,
        data?.errors ?? {},
      ),
    );
  },
);

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = authCallbacks.getToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; code?: string; errors?: LaravelValidationErrors }>) => {
    const ui = useUIStore.getState();

    // Network / CORS / timeout error (no HTTP response received)
    if (!error.response) {
      ui.addToast({
        title: 'Network error — unable to reach Waygrid API',
        description: 'Check that the Laravel server is running and retry.',
        variant: 'error',
      });
      return Promise.reject(
        new ApiError(
          'Unable to connect to Waygrid API. Please verify your connection and retry.',
          0,
          'NETWORK_ERROR',
        ),
      );
    }

    const { status, data } = error.response;
    const message = data?.message ?? error.message ?? 'Unexpected server error.';
    const code = data?.code ?? `HTTP_${status}`;
    const fieldErrors = data?.errors ?? {};

    if (status === 401) {
      const requestUrl = error.config?.url ?? '';
      const isLoginAttempt = requestUrl.includes('/auth/login');

      if (!isLoginAttempt) {
        authCallbacks.onUnauthorized();
        queryClient.clear();

        if (
          typeof window !== 'undefined' &&
          !window.location.pathname.startsWith('/login') &&
          !window.location.pathname.startsWith('/forgot-password') &&
          !window.location.pathname.startsWith('/reset-password') &&
          window.location.pathname !== '/track' &&
          !window.location.pathname.startsWith('/track/')
        ) {
          window.location.assign('/login');
        }
      }

      return Promise.reject(new ApiError(message, 401, code, fieldErrors));
    }

    if (status === 403) {
      ui.addToast({
        title: 'No permission',
        description: message || 'You do not have permission to perform this action.',
        variant: 'warning',
      });
      return Promise.reject(new ApiError(message, 403, code, fieldErrors));
    }

    if (status === 422) {
      return Promise.reject(new ApiError(message, 422, code, fieldErrors));
    }

    if (status >= 500) {
      ui.addToast({
        title: 'Server error',
        description: 'Something went wrong on the server. Please retry.',
        variant: 'error',
      });
    }

    return Promise.reject(new ApiError(message, status, code, fieldErrors));
  },
);

export interface RequestOptions {
  delayMs?: number;
  skipErrorSimulation?: boolean;
}

/**
 * Simulates an asynchronous REST request over local mock data when VITE_USE_MOCKS=true
 * (or for modules not yet migrated during phased rollout).
 */
export async function mockRequest<T>(
  resolver: () => T,
  options: RequestOptions = {},
): Promise<T> {
  const delay = options.delayMs ?? 160;

  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, delay);
  });

  if (!options.skipErrorSimulation && useUIStore.getState().simulateApiError) {
    throw new ApiError(
      'Simulated network timeout while contacting Waygrid API.',
      503,
      'SERVICE_UNAVAILABLE',
    );
  }

  return structuredClone(resolver());
}
