import { render, act } from '@testing-library/react';
import ShootingSystem from '@/lib/asteroid/_comp/Weapons/ShootingSystem';
import soundManager from '@/utils/audio/SoundManager';

jest.mock('@react-three/fiber', () => ({ useThree: () => ({ camera: {}, scene: {} }) }));
jest.mock('@/utils/audio/useSound', () => ({ useSound: () => ({ playSound: jest.fn() }) }));
jest.mock('@/utils/audio/SoundManager', () => ({ playShotgunShoot: jest.fn() }));
jest.mock('@/lib/asteroid/_comp/Weapons/CooldownManager', () => () => null);
jest.mock('@/_components/effects/Explosion', () => () => null);
jest.mock('@/_components/effects/MuzzleFlash', () => () => null);
jest.mock('@/_components/effects/ImpactEffect', () => () => null);
jest.mock('@/_components/effects/ShellCasing', () => () => null);

describe('ShootingSystem touch buttons', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  // An empty magazine stops handleShoot at the "empty" sound, so count reloads and poll reads.
  it('still sees FIRE and RELOAD while the game re-renders faster than it polls', () => {
    let reads = 0;
    const fire = {
      get current() {
        reads += 1;
        return true;
      },
    };
    const reload = { current: true };
    const reloaded = jest.fn();
    window.addEventListener('touchReload', reloaded);
    const element = () => (
      <ShootingSystem
        isGameOver
        weapon="spread"
        ammo={{ spread: 0 }}
        cooldowns={{ spread: 0 }}
        targets={[]}
        touchShootInputRef={fire}
        touchReloadInputRef={reload}
      />
    );

    const { rerender } = render(element());
    for (let frame = 0; frame < 20; frame += 1) {
      act(() => jest.advanceTimersByTime(16));
      rerender(element());
    }

    expect(reads).toBeGreaterThanOrEqual(5);
    expect(reloaded).toHaveBeenCalledTimes(1);
    expect(soundManager.playShotgunShoot).not.toHaveBeenCalled();
    window.removeEventListener('touchReload', reloaded);
  });
});
