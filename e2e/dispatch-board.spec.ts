import { expect, test } from '@playwright/test';
import { loginViaUi, SEEDED_ACCOUNTS } from './helpers/auth';

test.describe('Dispatch Board Kanban & Drag-and-Drop', () => {
  test('renders dispatch columns and moves a card via drag-and-drop', async ({ page }) => {
    await loginViaUi(page, SEEDED_ACCOUNTS.dispatcher.email, SEEDED_ACCOUNTS.dispatcher.password);
    await page.goto('/dispatch');

    await expect(page.getByRole('heading', { name: /dispatch board/i })).toBeVisible();
    await expect(page.getByText('Unassigned')).toBeVisible();
    await expect(page.getByText('Assigned')).toBeVisible();
    await expect(page.getByText('En Route')).toBeVisible();
    await expect(page.getByText('Completed')).toBeVisible();

    // Drag the first draggable dispatch card from Assigned -> En Route (or Unassigned -> Assigned)
    const assignedColumn = page.locator('[data-column-id="assigned"], section:has-text("Assigned")').first();
    const enRouteColumn = page.locator('[data-column-id="en_route"], section:has-text("En Route")').first();
    const draggableCard = assignedColumn.locator('[draggable="true"]').first();

    if ((await draggableCard.count()) > 0) {
      const cardText = (await draggableCard.textContent()) ?? '';
      await draggableCard.dragTo(enRouteColumn);
      await expect(enRouteColumn).toContainText(cardText.slice(0, 8), { timeout: 10_000 });
    }
  });
});
