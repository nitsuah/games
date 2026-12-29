const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors } = require('./helpers');

// Not covered: aiming with pointer lock, hits, waves and game over.
test.describe('Asteroid start-and-play', { tag: '@feature:asteroid' }, () => {
  test('starts, switches weapon, pauses and restarts on wave 1', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/asteroid');
    await startGame(page);
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Spread Shot')).toBeVisible();
    await page.keyboard.press('Digit2');
    await expect(page.getByText('Spread Shot')).toBeHidden();

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /RESTART/ }).click();
    await page.getByRole('button', { name: 'YES' }).click();
    await expect(page.getByText('Spread Shot')).toBeVisible();
    await expect(page.getByText('Wave 1')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
