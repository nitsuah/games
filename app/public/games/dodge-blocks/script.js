/* global DodgeTouch */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let player, blocks, score, running, frame;
let paused = false;

// The game is played in the canvas's own pixels; CSS scales the picture to fit the screen.
function getCanvasSize() {
  return { width: canvas.width, height: canvas.height };
}

function reset() {
  const size = getCanvasSize();
  const gameWidth = size.width;
  const gameHeight = size.height;
  player = { x: gameWidth * 0.44, y: gameHeight * 0.92, w: Math.max(30, gameWidth * 0.125), h: Math.max(15, gameHeight * 0.04) };
  blocks = [];
  score = 0;
  running = true;
  frame = 0;
}

function spawnBlock() {
  const size = getCanvasSize();
  const w = Math.max(30, Math.min(size.width * 0.2, 40 + Math.random() * 40));
  blocks.push({ x: Math.random() * (size.width - w), y: -20, w, h: Math.max(15, size.height * 0.04), speed: 2 + Math.random() * 3 });
}

function update() {
  if (!running || paused) return;
  const size = getCanvasSize();
  frame++;
  if (frame % 30 === 0) spawnBlock();
  blocks.forEach(b => b.y += b.speed);
  blocks = blocks.filter(b => b.y < size.height);
  blocks.forEach(b => {
    if (b.x < player.x + player.w && b.x + b.w > player.x && b.y < player.y + player.h && b.y + b.h > player.y) {
      running = false;
    }
  });
  if (running) score++;
}

function draw() {
  const size = getCanvasSize();
  ctx.clearRect(0, 0, size.width, size.height);
  ctx.fillStyle = '#00ffff';
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.fillStyle = '#ff0055';
  blocks.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));
  ctx.fillStyle = '#fff';
  ctx.font = Math.max(16, size.width * 0.06) + 'px sans-serif';
  ctx.fillText('Score: ' + score, 10, Math.max(25, size.height * 0.06));
  if (!running) {
    ctx.fillStyle = '#fff';
    ctx.font = Math.max(24, size.width * 0.1) + 'px sans-serif';
    ctx.fillText('Game Over', size.width * 0.22, size.height * 0.5);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

function move(dx) {
  if (paused) return;
  const size = getCanvasSize();
  player.x = Math.max(0, Math.min(size.width - player.w, player.x + dx));
}

document.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') move(-24);
  if (e.key === 'ArrowRight') move(24);
});

canvas.addEventListener('pointerdown', e => {
  if (paused) return;
  const r = canvas.getBoundingClientRect();
  player.x = DodgeTouch.steerFromPointer(e.clientX, r.left, r.width, player.x, player.w, canvas.width, 24);
});

document.getElementById('move-left').onclick = () => move(-24);
document.getElementById('move-right').onclick = () => move(24);
document.getElementById('restart').onclick = () => { reset(); };

reset();
loop();

// Inside the arcade page: fit the frame and obey the page's pause and restart controls.
if (window.self !== window.top) {
  document.documentElement.classList.add('embedded');
  // The sandboxed frame has an opaque origin, so take the parent's origin from the page's own URL.
  const parentOrigin = new URL(window.location.href).origin;
  // Keys pressed inside the frame never reach the page, so pass its pause keys up.
  window.addEventListener('keydown', e => {
    if (!e.repeat && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
      window.parent.postMessage({ type: 'arcade:pause-key' }, parentOrigin);
    }
  });
  window.addEventListener('message', e => {
    if (e.source !== window.parent || e.origin !== parentOrigin) return;
    if (e.data?.type === 'dodge:pause') paused = !!e.data.paused;
    if (e.data?.type === 'dodge:restart') reset();
  });
}
