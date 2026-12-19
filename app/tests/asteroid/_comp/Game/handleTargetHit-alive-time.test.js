import { handleTargetHit } from '@/lib/asteroid/_comp/Game/handleTargetHit';

describe('handleTargetHit - MIN_ALIVE_TIME & Already Hit', () => {
  let mockSetTargets;
  let mockSetHits;
  let mockSetScore;
  let mockSetCombo;
  let mockSetComboMultiplier;
  let mockOnHit;
  let comboTimerRef;
  let currentCombo;

  beforeEach(() => {
    currentCombo = 0;
    mockSetTargets = jest.fn();
    mockSetHits = jest.fn((fn) => {
      if (typeof fn === 'function') return fn(0);
      return fn;
    });
    mockSetScore = jest.fn((fn) => {
      if (typeof fn === 'function') return fn(0);
      return fn;
    });
    mockSetCombo = jest.fn((fn) => {
      if (typeof fn === 'function') {
        currentCombo = fn(currentCombo);
        return currentCombo;
      }
      currentCombo = fn;
      return fn;
    });
    mockSetComboMultiplier = jest.fn();
    mockOnHit = jest.fn();
    comboTimerRef = { current: null };

    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test('should ignore already hit targets', () => {
    let capturedTargetsUpdater;
    mockSetTargets = jest.fn((fn) => {
      capturedTargetsUpdater = fn;
    });

    const params = {
      targetId: 1,
      cooldowns: { spread: 0 },
      weapon: 'spread',
      ammo: { spread: 10 },
      setTargets: mockSetTargets,
      setHits: mockSetHits,
      setScore: mockSetScore,
      onHit: mockOnHit,
      targetRefs: { current: {} },
      setCombo: mockSetCombo,
      setComboMultiplier: mockSetComboMultiplier,
      comboTimerRef,
    };

    const spawnTime = performance.now() / 1000 - 5;
    const prevTargets = [
      { id: 1, size: 4, isHit: true, spawnTime, x: 0, y: 0, z: 0 },
    ];

    handleTargetHit(params);

    const result = capturedTargetsUpdater(prevTargets);

    // Should not process already hit target
    expect(result.length).toBe(1);
    expect(result[0].isHit).toBe(true);
  });

  test('should respect MIN_ALIVE_TIME before allowing hits', () => {
    let capturedTargetsUpdater;
    mockSetTargets = jest.fn((fn) => {
      capturedTargetsUpdater = fn;
    });

    const params = {
      targetId: 1,
      cooldowns: { spread: 0 },
      weapon: 'spread',
      ammo: { spread: 10 },
      setTargets: mockSetTargets,
      setHits: mockSetHits,
      setScore: mockSetScore,
      onHit: mockOnHit,
      targetRefs: { current: {} },
      setCombo: mockSetCombo,
      setComboMultiplier: mockSetComboMultiplier,
      comboTimerRef,
    };

    const spawnTime = performance.now() / 1000; // Just spawned (0 seconds ago)
    const prevTargets = [
      { id: 1, size: 4, isHit: false, spawnTime, x: 0, y: 0, z: 0 },
    ];

    handleTargetHit(params);

    const result = capturedTargetsUpdater(prevTargets);

    // Should not hit target that just spawned
    expect(result.length).toBe(1);
    expect(result[0].isHit).toBe(false);
  });
});
