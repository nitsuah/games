import { useEffect, useRef } from 'react';

/**
 * Game effects hook - handles combo milestones, kill streaks, muzzle flash, low health heartbeat
 */
export function useGameEffects({
  combo,
  ammo,
  weapon,
  health,
  gameOver,
  setShowKillStreak,
  setShowMuzzleFlash,
}) {
  // Play combo milestone sounds
  useEffect(() => {
    // Play sound at milestones: 5, 10, 15, 20, etc.
    if (combo > 0 && combo % 5 === 0) {
      // Dynamic import to ensure soundManager is available
      import('@/utils/audio/SoundManager').then((module) => {
        const soundManager = module.default;
        soundManager.playComboMilestone(combo);
      });
    }
  }, [combo]);

  // Show kill streak announcements at major milestones
  useEffect(() => {
    if (combo >= 10 && combo % 5 === 0) {
      setShowKillStreak(true);
      setTimeout(() => setShowKillStreak(false), 2000);
    }
  }, [combo, setShowKillStreak]);

  // Muzzle flash effect for high-power weapons
  const prevAmmoRef = useRef(ammo);
  useEffect(() => {
    // Trigger flash when firing explosive, plasma, or AA (high power weapons)
    if (['explosive', 'plasma', 'aa'].includes(weapon)) {
      if (ammo[weapon] < prevAmmoRef.current[weapon]) {
        setShowMuzzleFlash(true);
        setTimeout(() => setShowMuzzleFlash(false), 100);
      }
    }
    prevAmmoRef.current = ammo;
  }, [ammo, weapon, setShowMuzzleFlash]);

  // Low health heartbeat audio
  useEffect(() => {
    import('@/utils/audio/SoundManager').then((module) => {
      const soundManager = module.default;
      soundManager.updateHeartbeat(health);
    });

    // Cleanup: stop heartbeat when component unmounts or game ends
    return () => {
      import('@/utils/audio/SoundManager').then((module) => {
        module.default.stopHeartbeat();
      });
    };
  }, [health, gameOver]);
}
