/**
 * Feature flags derived from Vite build mode and environment variables.
 *
 * Demo quick-role switching is enabled automatically during local development
 * (`import.meta.env.DEV`) unless explicitly disabled via `VITE_ENABLE_DEMO_ROLES=false`.
 * In production builds it is OFF by default and only enabled when
 * `VITE_ENABLE_DEMO_ROLES=true` is explicitly set.
 */
export const DEMO_ROLES_ENABLED: boolean =
  import.meta.env.VITE_ENABLE_DEMO_ROLES === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_ROLES !== 'false');
