// Shared by the gameplay journeys (journeys*.spec.js).
const { expect } = require('@playwright/test');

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
function findPixels(page, match, selector = 'canvas', region = [0, 0, 1, 1]) {
  return page.evaluate(
    ([source, sel, [left, top, right, bottom]]) => {
      const accept = new Function('r', 'g', 'b', `return ${source}`);
      const c = document.querySelector(sel);
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      let x = 0;
      let y = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (!accept(data[i], data[i + 1], data[i + 2])) continue;
        const [px, py] = [(i / 4) % c.width, Math.floor(i / 4 / c.width)];
        if (px < left * c.width || px > right * c.width || py < top * c.height || py > bottom * c.height) continue;
        x += px;
        y += py;
        n += 1;
      }
      return n ? { x: x / n, y: y / n } : null;
    },
    [match, selector, region]
  );
}

const visible = (locator) => () => locator.isVisible();

module.exports = { open, gameFrame, playUntil, evidence, findPixels, visible };
