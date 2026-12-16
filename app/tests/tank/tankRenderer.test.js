import { drawTank, drawHealthBar, drawMiniMap, drawFrame } from '../../lib/tank/tankRenderer';

const createFakeCtx = () => {
  const ctx = {
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    beginPath: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    stroke: jest.fn(),
    fillText: jest.fn(),
    clearRect: jest.fn(),
    scale: jest.fn(),
    getContext: jest.fn(),
  };
  // Make it a Proxy so any missing method returns a jest.fn
  return new Proxy(ctx, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return jest.fn();
    },
  });
};

describe('drawTank', () => {
  it('calls ctx.save and ctx.restore equally and does not throw', () => {
    const ctx = createFakeCtx();
    const tank = { x: 100, y: 100, angle: 0.5, turretAngle: 1.0, color: '#00ff88', dark: '#005533', type: 'player' };
    expect(() => drawTank(ctx, tank, false, false, false)).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
    expect(ctx.save.mock.calls.length).toBeGreaterThan(0);
  });

  it('calls ctx.save and ctx.restore equally with shield and does not throw', () => {
    const ctx = createFakeCtx();
    const tank = { x: 100, y: 100, angle: 0.5, turretAngle: 1.0, color: '#00ff88', dark: '#005533', type: 'player' };
    expect(() => drawTank(ctx, tank, true, false, false)).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
    expect(ctx.save.mock.calls.length).toBeGreaterThan(0);
  });

  it('calls ctx.save and ctx.restore equally with speedBoost and does not throw', () => {
    const ctx = createFakeCtx();
    const tank = { x: 100, y: 100, angle: 0.5, turretAngle: 1.0, color: '#00ff88', dark: '#005533', type: 'player' };
    expect(() => drawTank(ctx, tank, false, true, false)).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
    expect(ctx.save.mock.calls.length).toBeGreaterThan(0);
  });
});

describe('drawHealthBar', () => {
  it('calls ctx.save and ctx.restore equally and does not throw', () => {
    const ctx = createFakeCtx();
    expect(() => drawHealthBar(ctx, 100, 100, 50, 100, '#00ff88')).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
  });

  it('draws correct bar color for different hp ratios', () => {
    const ctx = createFakeCtx();
    drawHealthBar(ctx, 100, 100, 80, 100, '#00ff88'); // > 0.5 green
    expect(ctx.fillStyle).toBe('#00ff88');

    drawHealthBar(ctx, 100, 100, 30, 100, '#00ff88'); // 0.25-0.5 yellow
    expect(ctx.fillStyle).toBe('#ffaa00');

    drawHealthBar(ctx, 100, 100, 10, 100, '#00ff88'); // < 0.25 red
    expect(ctx.fillStyle).toBe('#ff4444');
  });
});

describe('drawMiniMap', () => {
  it('calls ctx.save and ctx.restore equally and does not throw', () => {
    const ctx = createFakeCtx();
    const state = {
      walls: [{ x: 0, y: 0, w: 100, h: 100 }],
      enemies: [{ x: 200, y: 200, color: '#ff4444', hp: 60 }],
      powerUps: [{ x: 300, y: 300, type: 'health' }],
      player: { x: 400, y: 400 },
    };
    expect(() => drawMiniMap(ctx, state, 800, 600)).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
  });
});

describe('drawFrame', () => {
  it('does not throw when state is null', () => {
    const canvas = { getContext: () => createFakeCtx(), width: 800, height: 600 };
    expect(() => drawFrame(canvas, null, false)).not.toThrow();
  });

  it('calls ctx.save and ctx.restore equally and does not throw', () => {
    const ctx = createFakeCtx();
    const canvas = { getContext: () => ctx, width: 800, height: 600 };
    const state = {
      camera: { x: 400, y: 300 },
      walls: [{ x: 0, y: 0, w: 100, h: 100 }],
      enemies: [{ x: 200, y: 200, color: '#ff4444', hp: 60, maxHp: 60 }],
      powerUps: [{ x: 300, y: 300, type: 'health', pulse: 0 }],
      bullets: [{ x: 400, y: 400, vx: 5, vy: 0, owner: 'player' }],
      particles: [{ x: 500, y: 500, life: 10, maxLife: 20, color: '#fff', r: 3 }],
      player: { x: 400, y: 300, hp: 100, maxHp: 100, shieldTimer: 0, speedTimer: 0, invulnTimer: 0, angle: 0, turretAngle: 0, color: '#00ff88', dark: '#005533', type: 'player' },
      gameOver: false,
      score: 0,
    };
    expect(() => drawFrame(canvas, state, false)).not.toThrow();
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
    expect(ctx.save.mock.calls.length).toBeGreaterThan(0);
  });
});