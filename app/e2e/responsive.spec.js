// Every game, at every viewport in the matrix: load, start, and check the play
// surface is on screen and not covered. Screenshots are attached to the report.
// This is a smoke and layout check, not a gameplay journey.
const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors } = require('./helpers');

const VIEWPORTS = [
  { name: 'desktop 1365x768', size: { width: 1365, height: 768 }, touch: false },
  { name: 'laptop 1024x768', size: { width: 1024, height: 768 }, touch: false },
  { name: 'phone portrait 390x844', size: { width: 390, height: 844 }, touch: true },
  { name: 'phone landscape 844x390', size: { width: 844, height: 390 }, touch: true },
  { name: 'narrow phone 320x640', size: { width: 320, height: 640 }, touch: true },
];

const GAMES = [
  { path: 'asteroid', title: 'ASTEROID' },
  { path: 'fps', title: 'TANK BATTLE' },
  { path: 'breakout', title: 'BREAKOUT' },
  { path: 'flappy', title: 'FLAPPY BIRD' },
  { path: 'pong', title: 'PONG' },
  { path: 'snake', title: 'SNAKE' },
  { path: 'space-invaders', title: 'SPACE INVADERS' },
  { path: 'memory-match', title: 'MEMORY MATCH', surface: 'iframe' },
  { path: 'dodge-blocks', title: 'DODGE THE BLOCKS', surface: 'iframe' },
];

async function attachScreenshot(page, testInfo, name) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

for (const viewport of VIEWPORTS) {
  test.describe(`layout smoke, ${viewport.name}`, () => {
    test.use({ viewport: viewport.size, hasTouch: viewport.touch, isMobile: viewport.touch });

    for (const { path, title, surface = 'canvas' } of GAMES) {
      test(`${path} starts with its play surface on screen`, { tag: `@feature:${path}` }, async ({ page }, testInfo) => {
        const errors = trackPageErrors(page);
        await page.goto(`/${path}`);
        await expect(page.getByRole('heading', { name: title }).first()).toBeVisible();
        await attachScreenshot(page, testInfo, `${path} instructions`);
        await startGame(page);

        // Asteroid is landscape only on touch screens: portrait must say so.
        const rotate = path === 'asteroid' && viewport.touch && viewport.size.height > viewport.size.width;
        if (rotate) {
          await expect(page.getByRole('heading', { name: 'Rotate your device' })).toBeVisible();
        } else {
          const play = page.locator(surface).first();
          await expect(play).toBeVisible({ timeout: 15000 });
          // Polled: canvases size themselves after they mount.
          await expect.poll(() => play.evaluate((el) => {
            const box = el.getBoundingClientRect();
            const x = box.left + box.width / 2;
            const y = box.top + box.height / 2;
            const top = document.elementFromPoint(x, y);
            return {
              sized: box.width >= 200 && box.height >= 150,
              withinWidth: box.left >= -1 && box.right <= window.innerWidth + 1,
              // Overlays that pass clicks through are invisible to elementFromPoint.
              uncovered: top === el,
              fitsHeight: box.height <= window.innerHeight + 1,
            };
          })).toEqual({ sized: true, withinWidth: true, uncovered: true, fitsHeight: true });
          // Flappy sits in the scrolling cabinet; these fill the screen, so no edge may be cut off.
          if (['breakout', 'pong', 'space-invaders'].includes(path)) {
            const box = await play.boundingBox();
            expect(box.y).toBeGreaterThanOrEqual(-1);
            expect(box.y + box.height).toBeLessThanOrEqual(viewport.size.height + 1);
          }
          if (path === 'asteroid' && viewport.touch) {
            for (const control of await page.locator('[data-touch-control]').all()) {
              await expect(control).toBeInViewport({ ratio: 1 });
            }
          }
        }

        await attachScreenshot(page, testInfo, `${path} playing`);
        expect(errors).toEqual([]);
      });
    }
  });
}
