import { expect, test } from '@playwright/test';
import { loginViaUi, SEEDED_ACCOUNTS } from './helpers/auth';

test.describe('Authentication & Sanctum Session Lifecycle', () => {
  test('shows validation error on invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/work email/i).fill('admin@haulora.io');
    await page.getByLabel(/^password$/i).fill('wrong-password-123');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('signs in as seeded admin, persists session across reload, and signs out cleanly', async ({
    page,
  }) => {
    await loginViaUi(page, SEEDED_ACCOUNTS.admin.email, SEEDED_ACCOUNTS.admin.password);

    // Reload and confirm Sanctum /auth/me hydration keeps the workspace authenticated
    await page.reload();
    await expect(page).toHaveURL(/\/app/);

    // Sign out through User Menu
    await page.getByRole('button', { name: /user menu/i }).click();
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
