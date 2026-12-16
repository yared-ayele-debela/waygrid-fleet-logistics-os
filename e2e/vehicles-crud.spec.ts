import { expect, test } from '@playwright/test';
import { loginViaUi } from './helpers/auth';

test.describe('Fleet Vehicle CRUD', () => {
  test('creates, searches, edits, and deletes a fleet vehicle against Laravel API', async ({
    page,
  }) => {
    const suffix = Date.now().toString().slice(-4);
    const plate = `E2E-${suffix}-HL`;
    const vin = `HL2026E2E${Date.now().toString().slice(-8)}`;

    await loginViaUi(page);
    await page.goto('/fleet');

    // Open Add Vehicle drawer
    await page.getByRole('button', { name: /add vehicle/i }).click();
    await expect(page.getByRole('heading', { name: /add fleet vehicle/i })).toBeVisible();

    await page.getByLabel(/license plate/i).fill(plate);
    await page.getByLabel(/^vin/i).fill(vin);
    await page.getByLabel(/^make/i).fill('Volvo');
    await page.getByLabel(/^model \*/i).fill('FH16 E2E');
    await page.getByLabel(/max payload/i).fill('26000');

    await page.getByRole('button', { name: /register vehicle/i }).click();

    // Verify created vehicle appears via search
    const searchInput = page.getByPlaceholder(/search/i).first();
    await searchInput.fill(plate);
    await expect(page.getByText(plate)).toBeVisible({ timeout: 10_000 });

    // Open edit action for the created vehicle row
    const row = page.locator('tr', { hasText: plate }).first();
    await row.getByRole('button', { name: /edit/i }).click();
    await expect(page.getByRole('heading', { name: new RegExp(`Edit Vehicle.*${plate}`, 'i') })).toBeVisible();

    await page.getByLabel(/^model \*/i).fill('FH16 E2E Updated');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.getByText('FH16 E2E Updated')).toBeVisible({ timeout: 10_000 });

    // Clean up by deleting the created vehicle
    const updatedRow = page.locator('tr', { hasText: plate }).first();
    await updatedRow.getByRole('button', { name: /delete/i }).click();
    await page.getByRole('button', { name: /delete vehicle|confirm/i }).click();
    await expect(page.getByText(plate)).toHaveCount(0, { timeout: 10_000 });
  });
});
