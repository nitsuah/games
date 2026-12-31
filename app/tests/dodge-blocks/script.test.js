const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '../../public/games/dodge-blocks');

/** Loads the framed game into the test page, with the board shown at a size unlike its 320x480. */
function load(shown) {
  document.body.innerHTML = '<canvas id="game" width="320" height="480"></canvas>'
    + '<button id="move-left"></button><button id="restart"></button><button id="move-right"></button>';
  const rects = [];
  const canvas = document.getElementById('game');
  canvas.getContext = () => ({
    clearRect() {}, fillText() {},
    fillRect: (x, y, w, h) => rects.push({ x, y, w, h }),
  });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, ...shown });
  window.DodgeTouch = require(path.join(dir, 'touch.js'));
  window.requestAnimationFrame = (step) => { load.step = step; };
  new Function(fs.readFileSync(path.join(dir, 'script.js'), 'utf8'))();
  return { rects, canvas };
}

const inside = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 320 && r.y + r.h <= 480;

describe.each([
  ['larger than', { width: 347, height: 521 }],
  ['smaller than', { width: 180, height: 270 }],
])('Dodge Blocks on a board shown %s its drawing size', (_, shown) => {
  it('draws the player on the board', () => {
    const { rects } = load(shown);
    expect(inside(rects[0])).toBe(true);
    expect(rects[0].y).toBeGreaterThan(400);
  });

  it('keeps the player on the board at the far right', () => {
    const { rects } = load(shown);
    const right = document.getElementById('move-right');
    for (let i = 0; i < 30; i += 1) right.onclick();
    rects.length = 0;
    load.step();
    expect(rects[0].x + rects[0].w).toBe(320);
  });
});
