const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors, canvasHasPaint, pauseAndGoHome } = require('./helpers');

// Not covered: scoring a point, which needs timed flaps through a random gap.
test.describe('Flappy Bird start-and-play', { tag: '@feature:flappy' }, () => {
  test('flaps, crashes into GAME OVER and offers a clean retry', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/flappy');
    await startGame(page);
    await expect.poll(() => canvasHasPaint(page)).toBe(true);

    await page.getByRole('button', { name: 'START GAME' }).click();
    await page.keyboard.press('Space');
    // With no further flaps the bird falls to the ground.
    await expect(page.getByRole('heading', { name: 'GAME OVER' })).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
    await expect(page.getByRole('button', { name: 'START GAME' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'GAME OVER' })).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('pause menu Home control returns to the arcade', async ({ page }) => {
    await page.goto('/flappy');
    await startGame(page);
    await pauseAndGoHome(page);
  });
});
