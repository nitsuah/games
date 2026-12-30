import { useState, useCallback, useRef, useEffect } from 'react';
import { POWER_UPS } from './powerUpConfig';
import { createPausableTimers } from '../../utils/pausableTimers';

export default function usePowerUps(setHealth, setTargets, showFlash = () => {}, setAmmo = () => {}, paused = false) {
  const [shieldActive, setShieldActive] = useState(false);
  const [rapidFireActive, setRapidFireActive] = useState(false);
  const [slowMotionActive, setSlowMotionActive] = useState(false);
  const [invincibilityActive, setInvincibilityActive] = useState(false);
  const [speedBoostActive, setSpeedBoostActive] = useState(false);
  
  // Track cleanup functions for timeouts
  const cleanupFunctionsRef = useRef([]);
  // Power-up durations stop counting while the game is halted.
  const [timers] = useState(createPausableTimers);
  useEffect(() => { timers.setPaused(paused); }, [timers, paused]);
  
  // Cleanup all timeouts on unmount
  useEffect(() => {
    return () => {
      cleanupFunctionsRef.current.forEach(cleanup => cleanup());
      cleanupFunctionsRef.current = [];
      timers.clear();
    };
  }, [timers]);

  // A restart must not let the last run's power-ups expire into the new one.
  const clearPowerUpTimers = useCallback(() => {
    cleanupFunctionsRef.current.forEach(cleanup => cleanup());
    cleanupFunctionsRef.current = [];
    timers.clear();
  }, [timers]);

  const handlePowerUpCollect = useCallback(
    (type) => {
      const powerUp = POWER_UPS.find((p) => p.type === type);
      if (!powerUp) return;
      
      const cleanup = powerUp.effect({
        setHealth,
        setTargets,
        showFlash,
        setShieldActive,
        setRapidFireActive,
        setSlowMotionActive,
        setInvincibilityActive,
        setSpeedBoostActive,
        setAmmo,
        schedule: timers.schedule,
      });
      
      // Store cleanup function if returned
      if (cleanup && typeof cleanup === 'function') {
        cleanupFunctionsRef.current.push(cleanup);
      }
    },
    [setHealth, setTargets, showFlash, setAmmo, timers]
  );

  return {
    shieldActive,
    setShieldActive,
    rapidFireActive,
    setRapidFireActive,
    slowMotionActive,
    setSlowMotionActive,
    invincibilityActive,
    setInvincibilityActive,
    speedBoostActive,
    setSpeedBoostActive,
    handlePowerUpCollect,
    clearPowerUpTimers,
  };
}
