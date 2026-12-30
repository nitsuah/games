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

// Aim for Asteroid: the offset from the crosshair to the biggest rock on screen. The 3D view
// cannot be read back, so this decodes a screenshot. Rocks are dim; power-ups and HUD are bright.
async function sightRock(page) {
  const clip = { x: 0, y: 90, width: 1280, height: 430 };
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(
    async ({ png, clip }) => {
      const bytes = Uint8Array.from(atob(png), (ch) => ch.charCodeAt(0));
      const img = await createImageBitmap(new Blob([bytes]));
      const c = new OffscreenCanvas(img.width / 4, img.height / 4);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const at = (p) => ({ x: (p % c.width) * 4 + clip.x - 640, y: Math.floor(p / c.width) * 4 + clip.y - 360 });
      const lit = new Set();
      for (let p = 0; p < c.width * c.height; p++) {
        const rgb = d.slice(p * 4, p * 4 + 3);
        const hi = Math.max(...rgb);
        if (hi < 140 && hi - Math.min(...rgb) > 60 && Math.hypot(at(p).x, at(p).y) > 30) lit.add(p);
      }
      let best = [];
      while (lit.size) {
        const stack = [lit.values().next().value];
        const blob = [];
        lit.delete(stack[0]);
        while (stack.length) {
          const p = stack.pop();
          blob.push(p);
          for (const n of [p - 1, p + 1, p - c.width, p + c.width]) if (lit.delete(n)) stack.push(n);
        }
        if (blob.length > best.length) best = blob;
      }
      if (best.length < 4) return null;
      const mean = (axis) => best.reduce((sum, p) => sum + at(p)[axis], 0) / best.length;
      return { x: mean('x'), y: mean('y') };
    },
    { png, clip }
  );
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
    // A fixed sequence, so the rocks spawn and drift the same way on every run.
    await page.addInitScript(() => {
      let seed = 7;
      Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    });
    await page.clock.install();
    await page.goto('/asteroid');
    await startGame(page);
    await page.locator('canvas').first().waitFor();
    await page.clock.runFor(1500);
    await page.mouse.click(640, 360); // locks the pointer, so mouse movement turns the camera
    await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);

    const turn = (movementX, movementY = 0) =>
      page.evaluate((move) => document.dispatchEvent(new MouseEvent('mousemove', move)), { movementX, movementY });
    // 75 degree vertical field of view at 720px: 469px focal length; 0.002 rad per mouse count.
    const aim = (rock) => turn(Math.atan(rock.x / 469) / 0.002, Math.atan(rock.y / 469) / 0.002);
    const score = async () => Number((await page.getByText(/^Score: \d+$/).innerText()).replace(/\D/g, ''));

    await turn(Math.PI / 0.002); // the run starts facing away from the field
    for (let shot = 0; shot < 60 && !(await score()); shot++) {
      await page.clock.runFor(100);
      const rock = await sightRock(page);
      if (!rock) {
        await turn(200);
        continue;
      }
      await aim(rock);
      await page.keyboard.press('KeyR');
      await page.clock.runFor(50);
      await page.mouse.down();
      await page.clock.runFor(100);
      await page.mouse.up();
    }
    expect(await score()).toBeGreaterThan(0);
    await evidence(page, testInfo, 'asteroid-scored');

    // Fly into whatever is in sight until health runs out. With nothing in sight the ship has
    // left the field, so level it (the ` key) and look around: four headings, three pitches.
    const over = page.getByText('GAME OVER');
    let flying = false;
    let search = 0;
    for (let step = 0; step < 1500 && !(await over.isVisible()); step++) {
      const rock = await sightRock(page);
      if (rock) {
        await aim(rock);
      } else {
        await page.keyboard.press('Backquote');
        const pitch = [0, 0.7, -0.7][Math.floor(search / 4) % 3];
        await turn(((search % 4) * Math.PI) / 2 / 0.002, pitch / 0.002);
        search += 1;
      }
      if (!!rock !== flying) {
        flying = !!rock;
        await page.keyboard[flying ? 'down' : 'up']('KeyW');
      }
      await page.clock.runFor(rock ? 300 : 100);
    }
    await expect(over).toBeVisible();
    await evidence(page, testInfo, 'asteroid-over');
    expect(errors).toEqual([]);
  });
});
