// The same pause, resume, restart and home journey on every game that uses the shared controls.
const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors } = require('./helpers');

const GAMES = ['fps', 'breakout', 'flappy', 'pong', 'snake', 'space-invaders', 'memory-match', 'dodge-blocks'];

for (const game of GAMES) {
  test.describe(`${game} pause menu`, { tag: `@feature:${game}` }, () => {
    test('pauses by button and key, restarts without a reload and goes home', async ({ page }) => {
      const errors = trackPageErrors(page);
      await page.goto(`/${game}`);
      await startGame(page);
      await page.evaluate(() => { window.sameDocument = true; });

      const pause = page.getByRole('button', { name: 'Pause Game' });
      const resume = page.getByRole('button', { name: 'Resume', exact: true });

      await pause.click();
      await expect(resume).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(resume).toBeHidden();

      await page.keyboard.press('p');
      await expect(resume).toBeVisible();
      await page.getByRole('button', { name: 'Restart' }).click();
      await expect(pause).toBeVisible();
      expect(await page.evaluate(() => window.sameDocument)).toBe(true);

      await pause.click();
      await page.getByRole('button', { name: 'Home' }).click();
      await expect(page).toHaveURL(/\/$/);
      expect(errors).toEqual([]);
    });
  });
}

test('memory match keeps keyboard focus on the board after a key pause and resume', async ({ page }) => {
  await page.goto('/memory-match');
  await startGame(page);
  const card = page.frameLocator('iframe').locator('.card').first();
  await card.focus();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
});

test('the pause menu stays on screen on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/pong');
  await startGame(page);
  await page.getByRole('button', { name: 'Pause Game' }).click();
  for (const name of ['Resume', 'Restart', 'Home']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test('asteroid pauses with P and quits home without a browser prompt', { tag: '@feature:asteroid' }, async ({ page }) => {
  const dialogs = [];
  page.on('dialog', (dialog) => { dialogs.push(dialog.type()); dialog.accept(); });
  await page.goto('/asteroid');
  await startGame(page);
  await expect(page.getByRole('button', { name: 'Pause Game' })).toBeVisible();

  await page.evaluate(() => { window.sameDocument = true; });
  await page.keyboard.press('p');
  await page.getByRole('button', { name: /RESTART/ }).click();
  const confirm = page.getByRole('button', { name: 'YES' });
  if (await confirm.isVisible()) await confirm.click();
  await expect(page.getByRole('button', { name: 'Pause Game' })).toBeVisible();
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);

  await page.keyboard.press('p');
  await expect(page.getByRole('button', { name: /RESUME/ })).toBeVisible();
  await page.getByRole('button', { name: /QUIT/ }).click();
  await page.getByRole('button', { name: 'YES' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(dialogs).toEqual([]);
});
