const { test, expect } = require('@playwright/test');
const { startGame } = require('./helpers');

// Bricks and invaders start at least this far down their 600-unit boards.
const games = [
  { path: 'snake', firstRow: null },
  { path: 'breakout', firstRow: 60 / 600 },
  { path: 'space-invaders', firstRow: 50 / 600 },
];
const viewports = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const { path, firstRow } of games) {
  for (const viewport of viewports) {
    test(`${path} HUD stays readable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/${path}`);
      await startGame(page);

      const pause = await page.getByRole('button', { name: 'Pause Game' }).boundingBox();
      const board = await page.locator('canvas').boundingBox();
      // The whole board shows: nothing above or below is clipped by its box.
      const frame = await page.locator('canvas').locator('..').boundingBox();
      expect(board.y).toBeGreaterThanOrEqual(frame.y - 1);
      expect(board.y + board.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
      for (const stat of await page.getByTestId('game-hud').getByText(/^[A-Z]+: \d+$/).all()) {
        const box = await stat.boundingBox();
        // 14px text as drawn, after any scaling.
        if (viewport.width < viewport.height) expect(box.height).toBeGreaterThanOrEqual(16);
        expect(overlaps(box, pause)).toBe(false);
        expect(box.x).toBeGreaterThanOrEqual(board.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width + 1);
        if (firstRow) expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height * firstRow);
      }
    });
  }
}
