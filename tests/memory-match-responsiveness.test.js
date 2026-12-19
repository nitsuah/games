import { test, expect } from '@playwright/test';

test.describe('MemoryMatch Responsiveness', () => {
  test('mobile viewport (375px) board height', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const board = page.locator('#memory-match-board');
    await expect(board).toHaveCSS('height', '80vh');
  });

  test('desktop viewport (1440px) board height', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const board = page.locator('#memory-match-board');
    await expect(board).toHaveCSS('height', '80vh');
  });
});