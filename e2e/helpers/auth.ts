import { expect, type Page } from '@playwright/test';

export const SEEDED_ACCOUNTS = {
  admin: { email: 'admin@haulora.io', password: 'password' },
  dispatcher: { email: 'dispatch@haulora.io', password: 'password' },
  fleetManager: { email: 'fleet@haulora.io', password: 'password' },
  driver: { email: 'driver@haulora.io', password: 'password' },
} as const;

export async function loginViaUi(
  page: Page,
  email: string = SEEDED_ACCOUNTS.admin.email,
  password: string = SEEDED_ACCOUNTS.admin.password,
): Promise<void> {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /sign in to waygrid/i })).toBeVisible();

  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/^password$/i).fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();

  await expect(page).toHaveURL(/\/app/);
}
