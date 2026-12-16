import { expect, test } from '@playwright/test';
import { loginViaUi, SEEDED_ACCOUNTS } from './helpers/auth';

test.describe('Load Planning & Backend Balance Meter', () => {
  test('loads trailer bay grid, updates staging assignment, saves plan, and opens Mark Loaded confirmation', async ({
    page,
  }) => {
    await loginViaUi(page, SEEDED_ACCOUNTS.dispatcher.email, SEEDED_ACCOUNTS.dispatcher.password);
    await page.goto('/load-planning');

    await expect(page.getByRole('heading', { name: /load planning/i })).toBeVisible();

    // Backend balance meters render
    await expect(page.getByText(/payload capacity/i)).toBeVisible();
    await expect(page.getByText(/front \/ rear axle/i)).toBeVisible();
    await expect(page.getByText(/left \/ right lateral/i)).toBeVisible();

    // If a quick-place select is available on an editable planning vehicle, place a unit & save
    const quickPlace = page.locator('select[aria-label^="Assign "]').first();
    if ((await quickPlace.count()) > 0 && (await quickPlace.isEnabled())) {
      const firstBayOption = await quickPlace.locator('option').nth(1).getAttribute('value');
      if (firstBayOption) {
        await quickPlace.selectOption(firstBayOption);
        await expect(page.getByText(/unsaved changes/i)).toBeVisible();

        const saveBtn = page.getByRole('button', { name: /save plan/i });
        await saveBtn.click();
        await expect(page.getByText(/load plan saved/i)).toBeVisible({ timeout: 10_000 });
      }
    }

    // Verify Mark Loaded action button is rendered and opens confirmation modal when enabled
    const markLoadedBtn = page.getByRole('button', { name: /mark loaded/i });
    await expect(markLoadedBtn).toBeVisible();
    if (await markLoadedBtn.isEnabled()) {
      await markLoadedBtn.click();
      await expect(page.getByRole('heading', { name: /mark load plan as loaded/i })).toBeVisible();
      await page.getByRole('button', { name: /cancel/i }).click();
    }
  });
});
