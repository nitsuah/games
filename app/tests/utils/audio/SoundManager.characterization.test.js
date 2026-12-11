/**
 * Characterization tests: every Web Audio call each SoundManager method makes
 * (nodes, parameter automation, connections, noise samples, timers) is
 * recorded and hashed. Expected values were recorded from SoundManager.js
 * before it was split into modules.
 */
import { createHash } from 'crypto';

jest.mock('@/utils/audio/generateThrusterSound', () => ({
  generateThrusterSound: jest.fn(() => ({ start: jest.fn(), stop: jest.fn(), cleanup: jest.fn() })),
}));

let log;

function recordingContext({ panner = true } = {}) {
  let id = 0;
  const num = (v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v);
  const param = (name) => {
    const p = {};
    ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach(
      (method) => {
        p[method] = (...args) => log.push(`${name}.${method}(${args.map(num)})`);
      }
    );
    return p;
  };
  const node = (kind) => {
    const name = `${kind}#${id++}`;
    log.push(`create ${name}`);
    const n = {
      name,
      gain: param(`${name}.gain`),
      frequency: param(`${name}.frequency`),
      Q: param(`${name}.Q`),
      pan: param(`${name}.pan`),
      set type(value) {
        log.push(`${name}.type=${value}`);
      },
      set buffer(value) {
        log.push(`${name}.buffer=${value.name}:${value.digest()}`);
      },
      connect(target) {
        log.push(`${name}->${target.name}`);
        return target;
      },
      start: (t) => log.push(`${name}.start(${num(t)})`),
      stop: (t) => log.push(`${name}.stop(${num(t)})`),
    };
    return n;
  };
  const ctx = {
    currentTime: 0,
    sampleRate: 1000,
    destination: { name: 'destination' },
    createGain: () => node('gain'),
    createOscillator: () => node('oscillator'),
    createBiquadFilter: () => node('filter'),
    createBufferSource: () => node('bufferSource'),
    createBuffer: (channels, length, rate) => {
      const data = new Float32Array(length);
      log.push(`createBuffer(${channels},${length},${rate})`);
      return {
        name: `buffer#${id++}`,
        getChannelData: () => data,
        digest: () =>
          createHash('sha256')
            .update(Array.from(data, (v) => v.toFixed(5)).join())
            .digest('hex')
            .slice(0, 12),
      };
    },
    close: () => log.push('close'),
  };
  if (panner) ctx.createStereoPanner = () => node('panner');
  return ctx;
}

function freshManager(options) {
  window.AudioContext = jest.fn(function AudioContext() {
    log.push('new AudioContext');
    return recordingContext(options);
  });
  let mgr;
  jest.isolateModules(() => {
    mgr = require('@/utils/audio/SoundManager').default;
  });
  return mgr;
}

const digest = () =>
  `${log.length} ${createHash('sha256').update(log.join('\n')).digest('hex').slice(0, 16)}`;

beforeEach(() => {
  log = [];
  let seed = 1;
  jest.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const CALLS = [
  ['playExplosion', []],
  ['playExplosion', [0.1, -3]],
  ['playExplosion', [5, 0.5]],
  ['playPowerUpCollect', []],
  ['playPowerUpActivate', []],
  ['playPowerUpActivate', ['rapidFire']],
  ['playPowerUpActivate', ['shield']],
  ['playPowerUpActivate', ['health']],
  ['playPowerUpActivate', ['slowMotion']],
  ['playPowerUpActivate', ['damageBoost']],
  ['playPowerUpActivate', ['unknown']],
  ['playPowerUpDeactivate', []],
  ['playHitImpact', []],
  ['playHitImpact', [2, 1.5]],
  ['playLaserShoot', []],
  ['playLaserShoot', [2]],
  ['playShotgunShoot', []],
  ['playShotgunShoot', [2]],
  ['playCannonShoot', []],
  ['playCannonShoot', [2]],
  ['playComboMilestone', [5]],
  ['playComboMilestone', [20]],
  ['playKillStreak', [10]],
  ['playKillStreak', [90]],
  ['playWaveClear', []],
  ['playWaveClear', [0.2]],
];

it('makes the same Web Audio calls for every one-shot sound', () => {
  const results = CALLS.map(([method, args]) => {
    log = [];
    freshManager()[method](...args);
    return `${method}(${JSON.stringify(args)}) ${digest()}`;
  });
  expect(results).toMatchInlineSnapshot(`
    [
      "playExplosion([]) 47 521d62b6aa7f500b",
      "playExplosion([0.1,-3]) 47 98d339359f1830ee",
      "playExplosion([5,0.5]) 47 da5fe5a242366638",
      "playPowerUpCollect([]) 22 7714a9bcd71c5be1",
      "playPowerUpActivate([]) 21 5d097a541a361ba5",
      "playPowerUpActivate(["rapidFire"]) 21 18f7b6236e747472",
      "playPowerUpActivate(["shield"]) 21 932800cf46f1f0d3",
      "playPowerUpActivate(["health"]) 21 0db8e8f7ce7514cb",
      "playPowerUpActivate(["slowMotion"]) 21 9b06db5db38ead9b",
      "playPowerUpActivate(["damageBoost"]) 21 2697102258eb5dda",
      "playPowerUpActivate(["unknown"]) 21 91617b56a7f57619",
      "playPowerUpDeactivate([]) 15 16f67629980af26c",
      "playHitImpact([]) 18 b231f64a49ba31b9",
      "playHitImpact([2,1.5]) 18 d04cc8f5b4af6527",
      "playLaserShoot([]) 26 71ec46f901cb99f6",
      "playLaserShoot([2]) 26 f6b7fa512c7d8e8f",
      "playShotgunShoot([]) 30 c2154a46a083009c",
      "playShotgunShoot([2]) 30 db3c1d834423dc7a",
      "playCannonShoot([]) 36 3e39a811424cd63e",
      "playCannonShoot([2]) 36 4d87b8980305e564",
      "playComboMilestone([5]) 37 a0db5df8741fb17d",
      "playComboMilestone([20]) 48 18742884398fc57d",
      "playKillStreak([10]) 32 56f5eac4a69921b2",
      "playKillStreak([90]) 32 aea578ab6d8ab5aa",
      "playWaveClear([]) 98 107e8acf12fa177d",
      "playWaveClear([0.2]) 48 35bf8f62344a95f6",
    ]
  `);
});

it('makes the same calls without a stereo panner', () => {
  freshManager({ panner: false }).playExplosion(1, 0);
  expect(digest()).toMatchInlineSnapshot(`"42 2e1dd8e3f7d67ff9"`);
});

it('makes the same calls through the lifecycle, volume and heartbeat', () => {
  jest.useFakeTimers();
  const sm = freshManager();
  sm.initialize();
  sm.startThruster();
  sm.stopThruster();
  sm.setSfxVolume(0.3);
  sm.playLaserShoot();
  sm.startHeartbeat(10);
  jest.advanceTimersByTime(1200);
  sm.updateHeartbeat(25);
  jest.advanceTimersByTime(1200);
  sm.updateHeartbeat(80);
  jest.advanceTimersByTime(1200);
  sm.cleanup();
  sm.setSoundEnabled(false);
  sm.playExplosion();
  sm.startHeartbeat(5);
  expect(digest()).toMatchInlineSnapshot(`"163 06b4a0518e5f0bf0"`);
});

it('keeps the same state fields, methods and singleton export', () => {
  const sm = freshManager();
  const proto = Object.getPrototypeOf(sm);
  expect(sm.constructor.name).toMatchInlineSnapshot(`"SoundManager"`);
  expect(Object.keys(sm)).toMatchInlineSnapshot(`
    [
      "thrusterSound",
      "isInitialized",
      "audioCtx",
      "soundEnabled",
      "heartbeatInterval",
      "heartbeatGain",
      "masterGain",
      "sfxVolume",
    ]
  `);
  expect(
    Object.getOwnPropertyNames(proto)
      .sort()
      .map((name) => `${name}/${proto[name].length}`)
  ).toMatchInlineSnapshot(`
    [
      "_playExplosion/2",
      "cleanup/0",
      "constructor/0",
      "getOutputNode/1",
      "initialize/0",
      "playCannonShoot/0",
      "playComboMilestone/1",
      "playExplosion/0",
      "playHitImpact/0",
      "playKillStreak/1",
      "playLaserShoot/0",
      "playPowerUpActivate/0",
      "playPowerUpCollect/0",
      "playPowerUpDeactivate/0",
      "playShotgunShoot/0",
      "playWaveClear/0",
      "setSfxVolume/1",
      "setSoundEnabled/1",
      "startHeartbeat/1",
      "startThruster/0",
      "stopHeartbeat/0",
      "stopThruster/0",
      "updateHeartbeat/1",
    ]
  `);
  expect(Object.keys(proto)).toEqual([]);

  jest.isolateModules(() => {
    const first = require('@/utils/audio/SoundManager');
    expect(Object.keys(first)).toEqual(['default']);
    expect(require('@/utils/audio/SoundManager').default).toBe(first.default);
  });
});
