const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors, canvasHasPaint, pauseAndGoHome } = require('./helpers');

// Not covered: hits, power-ups and game over, which depend on where enemies spawn.
test.describe('Tank Battle start-and-play', { tag: '@feature:fps' }, () => {
  test('starts, drives and fires, using ammo', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/fps');
    await startGame(page);
    await expect.poll(() => canvasHasPaint(page)).toBe(true);
    const ammo = page.getByText('30', { exact: true });
    await expect(ammo).toBeVisible();

    await page.keyboard.down('KeyW');
    await page.keyboard.down('Space');
    await expect(ammo).toBeHidden();
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyW');
    expect(errors).toEqual([]);
  });

  test('pause menu Home control returns to the arcade', async ({ page }) => {
    await page.goto('/fps');
    await startGame(page);
    await pauseAndGoHome(page);
  });
});
