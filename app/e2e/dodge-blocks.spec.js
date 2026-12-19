const { test, expect } = require('@playwright/test');

// Standalone vanilla-JS canvas game served from /public; the arcade page hosts it in an iframe.
const GAME_URL = '/games/dodge-blocks/index.html';

// Reads the game's top-level `player` binding.
const playerX = (page) => page.evaluate('player.x');
const canvasWidth = (page) => page.evaluate('canvas.getBoundingClientRect().width');
const canvasHeight = (page) => page.evaluate('canvas.getBoundingClientRect().height');

test.describe('Dodge Blocks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(GAME_URL);
    // Wait for canvas to be sized
    await page.waitForFunction('canvas.getBoundingClientRect().width > 0');
  });

  test('renders the canvas with a player at the start position', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Dodge the Blocks' })).toBeVisible();
    const w = await canvasWidth(page);
    // Player starts at ~44% of canvas width
    expect(await playerX(page)).toBeCloseTo(w * 0.44, 5);
  });

  test('arrow keys move the player left and right', async ({ page }) => {
    const startX = await playerX(page);
    await page.keyboard.press('ArrowLeft');
    const afterLeft = await playerX(page);
    expect(afterLeft).toBeLessThan(startX);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const afterRight = await playerX(page);
    expect(afterRight).toBeGreaterThan(afterLeft);
  });

  test('player is clamped inside the canvas', async ({ page }) => {
    const w = await canvasWidth(page);
    // Move left to edge
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowLeft');
    expect(await playerX(page)).toBeCloseTo(0, 5);
    // Move right to edge
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight');
    expect(await playerX(page)).toBeCloseTo(w * 0.875, 5); // canvas width - player width (~12.5%)
  });

  test('restart resets the score and running state', async ({ page }) => {
    await page.waitForFunction('score > 0');
    await page.evaluate('score = 500; running = false');
    await page.getByRole('button', { name: 'Restart' }).click();
    expect(await page.evaluate('running')).toBe(true);
    expect(await page.evaluate('score')).toBeLessThan(10);
  });

  test('on-screen move-left and move-right buttons move the player', async ({ page }) => {
    const startX = await playerX(page);
    await page.getByRole('button', { name: 'Move left' }).click();
    const afterLeft = await playerX(page);
    expect(afterLeft).toBeLessThan(startX);
    await page.getByRole('button', { name: 'Move right' }).click();
    const afterRight = await playerX(page);
    expect(afterRight).toBeGreaterThan(afterLeft);
  });

  test('move buttons have minimum 44x44 touch target', async ({ page }) => {
    const leftBtn = page.getByRole('button', { name: 'Move left' });
    const rightBtn = page.getByRole('button', { name: 'Move right' });
    const leftBox = await leftBtn.boundingBox();
    const rightBox = await rightBtn.boundingBox();
    expect(leftBox.width).toBeGreaterThanOrEqual(44);
    expect(leftBox.height).toBeGreaterThanOrEqual(44);
    expect(rightBox.width).toBeGreaterThanOrEqual(44);
    expect(rightBox.height).toBeGreaterThanOrEqual(44);
  });

  // Responsive viewport tests
  test.describe('Responsive layouts', () => {
    test('portrait mobile (320x640) - canvas fits without horizontal overflow', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      await page.waitForFunction('canvas.getBoundingClientRect().width > 0');
      const w = await canvasWidth(page);
      expect(w).toBeLessThanOrEqual(320);
      // Canvas should have 2:3 aspect ratio approximately
      const h = await canvasHeight(page);
      expect(h / w).toBeCloseTo(1.5, 1);
    });

    test('landscape mobile (844x390) - canvas scales to viewport height', async ({ page }) => {
      await page.setViewportSize({ width: 844, height: 390 });
      await page.reload();
      await page.waitForFunction('canvas.getBoundingClientRect().width > 0');
      const w = await canvasWidth(page);
      const h = await canvasHeight(page);
      expect(h / w).toBeCloseTo(1.5, 1);
    });

    test('desktop (1365x768) - canvas respects max width', async ({ page }) => {
      await page.setViewportSize({ width: 1365, height: 768 });
      await page.reload();
      await page.waitForFunction('canvas.getBoundingClientRect().width > 0');
      const w = await canvasWidth(page);
      expect(w).toBeLessThanOrEqual(320); // max-width constraint
    });
  });
});
