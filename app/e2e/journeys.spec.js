// One full journey per game: a real mechanic, a score change, then game over or a win.
// Randomness is seeded and time runs on Playwright's fake clock, so no game needs a
// test hook. Each journey records video, pass or fail, and screenshots its end state.
const { test, expect } = require('@playwright/test');
const { startGame, trackPageErrors } = require('./helpers');

test.use({ video: 'on' });
test.describe.configure({ timeout: 180000 });

// Must run before the page loads. `value` pins Math.random; otherwise it is seeded.
async function open(page, path, value) {
  await page.addInitScript((pinned) => {
    let seed = 7;
    Math.random =
      pinned === null
        ? () => (seed = (seed * 48271) % 2147483647) / 2147483647
        : () => pinned;
  }, value ?? null);
  await page.clock.install();
  await page.goto(path);
}

// The arcade page's framed game, once it is loaded and no longer held paused.
async function gameFrame(page, name) {
  let frame;
  await expect.poll(() => Boolean((frame = page.frames().find((f) => f.url().includes(`/games/${name}/`))))).toBe(true);
  await frame.waitForLoadState();
  // The page's entry animation runs on real time, so wait for the frame to stop moving:
  // a click sent while it is still growing lands beside its target.
  const box = async () => JSON.stringify(await page.locator('iframe').boundingBox());
  await expect
    .poll(async () => {
      const before = await box();
      await page.waitForTimeout(300);
      return before === (await box());
    })
    .toBe(true);
  await expect.poll(() => frame.evaluate('paused')).toBe(false);
  return frame;
}

// Advances the game in steps, letting `act` steer between them, until `done` is true.
async function playUntil(page, done, { act, step = 500, limit = 180000 } = {}) {
  for (let spent = 0; spent < limit; spent += step) {
    if (await done()) return;
    if (act) await act();
    await page.clock.runFor(step);
  }
  expect(await done(), `not reached after ${limit} ms of game time`).toBe(true);
}

async function evidence(page, testInfo, name) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

// Centre of the canvas pixels that `match` accepts, or null. `match` is source text.
function findPixels(page, match, selector = 'canvas') {
  return page.evaluate(
    ([source, sel]) => {
      const accept = new Function('r', 'g', 'b', `return ${source}`);
      const c = document.querySelector(sel);
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      let x = 0;
      let y = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (!accept(data[i], data[i + 1], data[i + 2])) continue;
        x += (i / 4) % c.width;
        y += Math.floor(i / 4 / c.width);
        n += 1;
      }
      return n ? { x: x / n, y: y / n } : null;
    },
    [match, selector]
  );
}

const visible = (locator) => () => locator.isVisible();

// Point the ship at a rock: the biggest to shoot, or the nearest to ram. Reads the game's own
// rock and camera positions (window.__journey), so aiming does not depend on rendered pixels.
async function aimAtRock(page, pick) {
  await page.evaluate((pick) => {
    const { camera, targets } = window.__journey.asteroid;
    const from = camera.position;
    const distance = (t) => Math.hypot(t.x - from.x, t.y - from.y, t.z - from.z);
    const rank = pick === 'biggest' ? (t) => -t.size / distance(t) : distance;
    const rock = targets.filter((t) => !t.isHit).sort((a, b) => rank(a) - rank(b))[0];
    if (!rock) return;
    const [dx, dy, dz] = [rock.x - from.x, rock.y - from.y, rock.z - from.z];
    const turn = Math.atan2(-dx, -dz) - camera.rotation.y;
    const tilt = Math.atan2(dy, Math.hypot(dx, dz)) - camera.rotation.x;
    // Mouse movement turns the camera 0.002 rad per count.
    document.dispatchEvent(
      new MouseEvent('mousemove', {
        movementX: -Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.002,
        movementY: -tilt / 0.002,
      })
    );
  }, pick);
}

test.describe('Gameplay journeys', { tag: '@journey' }, () => {
  test('Snake: steers to food, scores, then hits a wall', { tag: '@feature:snake' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/snake');
    await startGame(page);

    const head = () => findPixels(page, 'r === 0 && g > 100 && g < 160 && b === 0');
    const food = () => findPixels(page, 'r > 200 && g < 60 && b < 60');
    let last = await head();
    await playUntil(page, visible(page.getByText('SCORE: 1', { exact: true })), {
      step: 100,
      limit: 30000,
      act: async () => {
        const [h, f] = [await head(), await food()];
        if (!h || !f) return;
        const [mx, my] = [h.x - last.x, h.y - last.y];
        last = h;
        const dx = Math.abs(f.x - h.x) > 5 ? Math.sign(f.x - h.x) : 0;
        const dy = Math.abs(f.y - h.y) > 5 ? Math.sign(f.y - h.y) : 0;
        // A snake cannot turn back on itself: take an axis that leads forward, or step aside.
        let move;
        if (dx && dx * mx >= 0) move = [dx, 0];
        else if (dy && dy * my >= 0) move = [0, dy];
        else move = mx ? [0, h.y > 200 ? -1 : 1] : [h.x > 200 ? -1 : 1, 0];
        const key = move[0] ? (move[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : move[1] > 0 ? 'ArrowDown' : 'ArrowUp';
        await page.keyboard.press(key);
      },
    });

    await playUntil(page, visible(page.getByRole('heading', { name: 'GAME OVER' })));
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Breakout: moves the paddle, breaks a brick, then loses every life', { tag: '@feature:breakout' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/breakout');
    await startGame(page);

    const board = page.getByTestId('game-container');
    await playUntil(page, visible(board.getByText(/SCORE: [1-9]/)));
    // Park the paddle in a corner and let the balls go.
    await page.keyboard.down('ArrowLeft');
    await playUntil(page, visible(page.getByRole('heading', { name: /GAME OVER/i })), { limit: 300000 });
    await page.keyboard.up('ArrowLeft');
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Pong: moves the paddle and plays a match to a winner', { tag: '@feature:pong' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/pong');
    await startGame(page);

    await page.keyboard.down('ArrowUp');
    await page.clock.runFor(500);
    await page.keyboard.up('ArrowUp');
    await playUntil(page, visible(page.getByRole('heading', { name: /WINS!/ })), { limit: 300000 });
    await expect(page.getByText(/Final Score: (5 - \d|\d - 5)/)).toBeVisible();
    await evidence(page, testInfo, 'match-won');
    expect(errors).toEqual([]);
  });

  test('Flappy Bird: flaps through a pipe, scores, then crashes', { tag: '@feature:flappy' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/flappy', 0.5); // every gap is centred
    await startGame(page);
    await page.getByRole('button', { name: 'START GAME' }).click();

    const height = await page.locator('canvas').evaluate((c) => c.height);
    const bird = () => findPixels(page, 'r === 241 && g === 196 && b === 15');
    let last = 0;
    await playUntil(page, async () => (await page.locator('canvas + div').innerText()) !== '0', {
      step: 50,
      limit: 30000,
      act: async () => {
        const b = await bird();
        if (b && b.y > height / 2 + 20 && b.y >= last) await page.keyboard.press('Space');
        last = b ? b.y : last;
      },
    });
    await playUntil(page, visible(page.getByRole('heading', { name: 'GAME OVER' })));
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Space Invaders: moves, shoots an invader, then is overrun', { tag: '@feature:space-invaders' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/space-invaders');
    await startGame(page);

    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(500);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('Space');
    await page.keyboard.down('ArrowRight');
    await playUntil(page, visible(page.getByText(/SCORE: [1-9]/)), { limit: 30000 });
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('Space');
    await playUntil(page, visible(page.getByRole('heading', { name: /GAME OVER/i })), { step: 2000, limit: 600000 });
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Tank Battle: aims, fires, scores a kill, then is destroyed', { tag: '@feature:fps' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/fps');
    await startGame(page);

    const enemy = () => findPixels(page, '(r === 255 && g === 68 && b === 68) || (r === 255 && g === 170 && b === 0)');
    await playUntil(page, visible(page.getByText(/^(100|150|250)$/)), {
      step: 200,
      act: async () => {
        const e = await enemy();
        if (!e) return;
        await page.mouse.move(e.x, e.y);
        await page.mouse.down();
      },
    });
    await page.mouse.up();
    await playUntil(page, visible(page.getByRole('button', { name: /PLAY AGAIN/ })), { step: 2000, limit: 600000 });
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Memory Match: flips cards, matches every pair and wins', { tag: '@feature:memory-match' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/memory-match');
    await startGame(page);

    const frame = await gameFrame(page, 'memory-match');
    const symbols = await frame.evaluate('cards.map((c) => c.symbol)');
    const cards = frame.locator('#game .card');
    for (const symbol of new Set(symbols)) {
      for (const [i, s] of symbols.entries()) if (s === symbol) await cards.nth(i).click();
      await page.clock.runFor(1500);
    }
    await expect(frame.locator('#game .card.matched')).toHaveCount(symbols.length);
    await expect(frame.getByText(/you (win|won)|completed|all pairs/i).first()).toBeVisible();
    await evidence(page, testInfo, 'win');
    expect(errors).toEqual([]);
  });

  test('Dodge Blocks: moves, survives for a score, then is hit', { tag: '@feature:dodge-blocks' }, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await open(page, '/dodge-blocks', 0.5); // blocks fall down the middle
    await startGame(page);

    const frame = await gameFrame(page, 'dodge-blocks');
    const start = await frame.evaluate('player.x');
    await frame.locator('#move-left').click();
    await expect.poll(() => frame.evaluate('player.x')).toBeLessThan(start);
    await frame.locator('#move-right').click();
    await playUntil(page, () => frame.evaluate('!running'), { limit: 60000 });
    expect(await frame.evaluate('score')).toBeGreaterThan(0);
    await evidence(page, testInfo, 'game-over');
    expect(errors).toEqual([]);
  });

  test('Asteroid: aims and destroys a rock, then is battered until the run ends', { tag: '@feature:asteroid' }, async ({ page }, testInfo) => {
    test.setTimeout(400000);
    const errors = trackPageErrors(page);
    // A fixed random sequence and a clock that moves only when the test says so: the rocks spawn
    // and drift the same way on every run.
    await page.addInitScript(() => {
      let seed = 7;
      Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      window.__journey = {};
    });
    await page.clock.install({ time: 0 });
    await page.goto('/asteroid');
    await startGame(page);
    await page.locator('canvas').first().waitFor();
    await page.clock.pauseAt(60000);
    await page.clock.runFor(500);
    expect(
      await page.evaluate(() => !!window.__journey.asteroid),
      'the app must be built with NEXT_PUBLIC_E2E_HOOKS=1 (see docs/TESTING.md)'
    ).toBe(true);
    await page.mouse.click(640, 360); // locks the pointer, so mouse movement turns the camera
    await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
    const score = async () => Number((await page.getByText(/^Score: \d+$/).innerText()).replace(/\D/g, ''));

    for (let shot = 0; shot < 60 && !(await score()); shot++) {
      await aimAtRock(page, 'biggest');
      await page.keyboard.press('KeyR');
      await page.clock.runFor(50);
      await page.mouse.down();
      await page.clock.runFor(100);
      await page.mouse.up();
      await page.clock.runFor(100);
    }
    expect(await score()).toBeGreaterThan(0);
    await evidence(page, testInfo, 'asteroid-scored');

    // Ram the nearest rock until health runs out.
    const over = page.getByText('GAME OVER');
    await page.keyboard.down('KeyW');
    for (let step = 0; step < 1500 && !(await over.isVisible()); step++) {
      await aimAtRock(page, 'nearest');
      await page.clock.runFor(200);
    }
    await expect(over).toBeVisible();
    await evidence(page, testInfo, 'asteroid-over');
    expect(errors).toEqual([]);
  });
});
