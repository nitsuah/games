const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors, canvasHasPaint, pauseAndGoHome } = require('./helpers');

// Horizontal position of the player's ship: the green pixels near the bottom of the canvas.
function shipX(page) {
  return page.evaluate(() => {
    const c = document.querySelector('canvas');
    const top = Math.floor(c.height * 0.85);
    const { data } = c.getContext('2d').getImageData(0, top, c.width, c.height - top);
    let sum = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 80 && data[i + 1] > 180 && data[i + 2] < 80) {
        sum += (i / 4) % c.width;
        n += 1;
      }
    }
    return n ? sum / n : null;
  });
}

// Not covered: losing every life and clearing a wave, which depend on random enemy fire.
test.describe('Space Invaders start-and-play', { tag: '@feature:space-invaders' }, () => {
  test('moves the ship and scores by shooting', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/space-invaders');
    await startGame(page);
    await expect.poll(() => canvasHasPaint(page)).toBe(true);

    await expect.poll(() => shipX(page)).not.toBeNull();
    const before = await shipX(page);
    await page.keyboard.down('ArrowLeft');
    await expect.poll(() => shipX(page)).toBeLessThan(before - 40);
    await page.keyboard.up('ArrowLeft');

    await page.keyboard.down('Space');
    // Sweep so shields can't block every shot.
    await page.keyboard.down('ArrowRight');
    await expect(page.getByText(/SCORE: [1-9]/)).toBeVisible({ timeout: 20000 });
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('Space');
    expect(errors).toEqual([]);
  });

  test('pause menu Home control returns to the arcade', async ({ page }) => {
    await page.goto('/space-invaders');
    await startGame(page);
    await pauseAndGoHome(page);
  });
});
