// The journeys' mobile half: every game driven only by touch on an emulated phone, using the
// controls a player would, with a visible state change. Touches are dispatched through CDP so
// fingers can be held and dragged, which makes this Chromium only.
const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors } = require('./helpers');
const { open, gameFrame, playUntil, evidence, findPixels, visible } = require('./journeyHelpers');

test.use({ video: 'on', hasTouch: true, isMobile: true });
test.describe.configure({ timeout: 180000 });

async function finger(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return {
    down: (x, y) => send('touchStart', [{ x, y }]),
    move: (x, y) => send('touchMove', [{ x, y }]),
    up: () => send('touchEnd', []),
  };
}

// Press inside a control and hold, pushed toward one edge (dx, dy in -1..1).
async function hold(page, touch, control, dx = 0, dy = 0) {
  const box = await control.boundingBox();
  const centre = [box.x + box.width / 2, box.y + box.height / 2];
  await touch.down(...centre);
  await touch.move(centre[0] + (dx * box.width) / 3, centre[1] + (dy * box.height) / 3);
}

// The thumb sticks are the touch controls that are not buttons.
const sticks = (page) => page.locator('div[data-touch-control]');
const fireButton = (page) => page.getByRole('button', { name: 'FIRE', exact: true });

async function begin(page, path, value) {
  const errors = trackPageErrors(page);
  await open(page, path, value);
  await startGame(page);
  return errors;
}

async function finish(page, testInfo, errors) {
  await evidence(page, testInfo, `after touch ${page.viewportSize().width}x${page.viewportSize().height}`);
  expect(errors).toEqual([]);
}

for (const viewport of [
  { name: 'phone portrait 390x844', size: { width: 390, height: 844 } },
  { name: 'phone landscape 844x390', size: { width: 844, height: 390 } },
  { name: 'narrow phone 320x640', size: { width: 320, height: 640 } },
]) {
  test.describe(`Touch journeys, ${viewport.name}`, { tag: '@journey' }, () => {
    test.use({ viewport: viewport.size });

    test('Breakout: drags the paddle to both sides', { tag: '@feature:breakout' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/breakout');
      const touch = await finger(page);
      const box = await page.locator('canvas').boundingBox();
      const paddle = () => findPixels(page, 'r + g + b > 200', 'canvas', [0, 0.9, 1, 1]);
      const width = await page.locator('canvas').evaluate((c) => c.width);
      const y = box.y + box.height * 0.8;

      await touch.down(box.x + box.width / 2, y);
      await touch.move(box.x + 10, y);
      await page.clock.runFor(200);
      await expect.poll(async () => (await paddle()).x).toBeLessThan(width * 0.3);
      await touch.move(box.x + box.width - 10, y);
      await page.clock.runFor(200);
      await expect.poll(async () => (await paddle()).x).toBeGreaterThan(width * 0.7);
      await touch.up();
      await finish(page, testInfo, errors);
    });

    test('Pong: drags the paddle up and down', { tag: '@feature:pong' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/pong');
      const touch = await finger(page);
      const box = await page.locator('canvas').boundingBox();
      const paddle = () => findPixels(page, 'r === 255 && g === 255 && b === 255', 'canvas', [0.9, 0, 1, 1]);
      const height = await page.locator('canvas').evaluate((c) => c.height);
      const x = box.x + box.width / 2;

      await touch.down(x, box.y + box.height / 2);
      await touch.move(x, box.y + 5);
      await page.clock.runFor(200);
      await expect.poll(async () => (await paddle()).y).toBeLessThan(height * 0.3);
      await touch.move(x, box.y + box.height - 5);
      await page.clock.runFor(200);
      await expect.poll(async () => (await paddle()).y).toBeGreaterThan(height * 0.7);
      await touch.up();
      await finish(page, testInfo, errors);
    });

    test('Flappy Bird: a tap lifts the falling bird', { tag: '@feature:flappy' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/flappy', 0.5);
      const touch = await finger(page);
      // The page's entry animation runs on real time: let the canvas settle before aiming at it.
      const settled = async () => JSON.stringify(await page.locator('canvas').boundingBox());
      await expect
        .poll(async () => {
          const before = await settled();
          await page.waitForTimeout(300);
          return before === (await settled());
        })
        .toBe(true);
      await page.clock.pauseAt(Date.now() + 60000); // only runFor moves the game from here
      await page.clock.runFor(100); // let the game's loop absorb that jump before it starts
      await page.getByRole('button', { name: 'START GAME' }).tap();
      const bird = async () => (await findPixels(page, 'r === 241 && g === 196 && b === 15')).y;

      await page.clock.runFor(40); // a short phone screen leaves the bird little room to fall
      const before = await bird();
      await page.clock.runFor(60);
      expect(await bird()).toBeGreaterThan(before); // falling
      const falling = await bird();
      // A raw touch: locator.tap() waits for animation frames, which the paused clock holds.
      const box = await page.locator('canvas').boundingBox();
      await touch.down(box.x + box.width / 2, box.y + box.height / 2);
      await touch.up();
      await playUntil(page, async () => (await bird()) < falling, { step: 20, limit: 300 });
      await finish(page, testInfo, errors);
    });

    test('Snake: the thumb stick turns the snake upward', { tag: '@feature:snake' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/snake');
      const touch = await finger(page);
      const head = async () => (await findPixels(page, 'r === 0 && g > 100 && g < 160 && b === 0')).y;

      const before = await head();
      await hold(page, touch, sticks(page), 0, -1);
      await page.clock.runFor(2000);
      await touch.up();
      expect(await head()).toBeLessThan(before);
      await finish(page, testInfo, errors);
    });

    test('Space Invaders: steers with the stick and scores with FIRE', { tag: '@feature:space-invaders' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/space-invaders');
      const touch = await finger(page);
      const ship = async () => (await findPixels(page, 'r === 0 && g === 255 && b === 0', 'canvas', [0, 0.85, 1, 1])).x;

      await page.clock.runFor(100);
      const before = await ship();
      await hold(page, touch, sticks(page), -1, 0);
      await page.clock.runFor(500);
      await touch.up();
      expect(await ship()).toBeLessThan(before);

      await playUntil(page, visible(page.getByText(/SCORE: [1-9]/)), {
        limit: 30000,
        act: () => fireButton(page).tap(),
      });
      await finish(page, testInfo, errors);
    });

    test('Tank Battle: FIRE spends a shell', { tag: '@feature:fps' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/fps');
      const touch = await finger(page);
      const ammo = async () => Number(await page.getByText('🔫').locator('..').locator('span').last().innerText());

      await page.clock.runFor(200);
      const full = await ammo();
      // Held, because one spent shell comes back at once: only sustained fire shows.
      await hold(page, touch, fireButton(page));
      await page.clock.runFor(1500);
      expect(await ammo()).toBeLessThan(full);
      await touch.up();
      await finish(page, testInfo, errors);
    });

    test('Memory Match: tapping two cards counts a move', { tag: '@feature:memory-match' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/memory-match');
      const frame = await gameFrame(page, 'memory-match');
      const cards = frame.locator('#game .card');

      const symbols = await frame.evaluate('cards.map((c) => c.symbol)');

      // Check each face before time moves on: a mismatched pair turns back over.
      await cards.nth(0).tap();
      await expect(cards.nth(0)).toHaveText(symbols[0]);
      await cards.nth(1).tap();
      await expect(cards.nth(1)).toHaveText(symbols[1]);
      await page.clock.runFor(1500);
      // The board shows its move count only on winning, so read the game's own counter.
      await expect.poll(() => frame.evaluate('moves')).toBe(1);
      await finish(page, testInfo, errors);
    });

    test('Dodge Blocks: a tap on the board moves the player', { tag: '@feature:dodge-blocks' }, async ({ page }, testInfo) => {
      const errors = await begin(page, '/dodge-blocks', 0.5);
      const frame = await gameFrame(page, 'dodge-blocks');
      const canvas = frame.locator('canvas');
      const box = await canvas.boundingBox();
      const start = await frame.evaluate('player.x');

      await canvas.tap({ position: { x: box.width * 0.1, y: box.height / 2 } });
      await expect.poll(() => frame.evaluate('player.x')).toBeLessThan(start);
      await finish(page, testInfo, errors);
    });
  });
}

test.describe('Touch journeys, phone landscape 844x390', { tag: '@journey' }, () => {
  test.use({ viewport: { width: 844, height: 390 } });

  // Asteroid asks phones to rotate, so its touch journey is landscape.
  test('Asteroid: FIRE, both sticks and RELOAD all act on the ship', { tag: '@feature:asteroid' }, async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      window.__journey = {};
    });
    const errors = await begin(page, '/asteroid');
    const touch = await finger(page);
    await page.locator('canvas').first().waitFor();
    await page.clock.runFor(5000); // the ship is held until the wave announcement clears
    await page.clock.pauseAt(Date.now() + 60000); // only runFor moves the game from here
    const ammo = async () => Number((await page.getByText(/^\d+ \/ 30$/).innerText()).split('/')[0]);
    const ship = () =>
      page.evaluate(() => {
        const { position, rotation } = window.__journey.asteroid.camera;
        return { z: position.z, heading: rotation.y };
      });

    const [move, aim] = [sticks(page).first(), sticks(page).last()];
    const start = await ship();
    await hold(page, touch, move, 0, -1);
    await page.clock.runFor(500);
    await touch.up();
    expect((await ship()).z).not.toBeCloseTo(start.z, 1);
    await hold(page, touch, aim, 1, 0);
    await page.clock.runFor(500);
    await touch.up();
    expect((await ship()).heading).not.toBeCloseTo(start.heading, 2);
    // Checked while still held: releasing also sends the page a mouse click, which shoots by itself.
    // Sticks go first, because in desktop Chromium that click locks the pointer and freezes them.
    const full = await ammo();
    await hold(page, touch, fireButton(page));
    await page.clock.runFor(500);
    expect(await ammo()).toBeLessThan(full);
    await touch.up();

    // RELOAD refills what FIRE spent.
    const spent = await ammo();
    // A raw touch: locator.tap() waits for animation frames, which the paused clock holds.
    await hold(page, touch, page.getByRole('button', { name: 'RELOAD' }));
    await page.clock.runFor(200);
    await touch.up();
    await page.clock.runFor(5000);
    expect(await ammo()).toBeGreaterThan(spent);
    await finish(page, testInfo, errors);
  });
});
