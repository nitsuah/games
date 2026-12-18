import { useEffect, useRef } from 'react';

/**
 * Wave completion hook - handles wave progression when all targets destroyed
 */
export function useWaveCompletion({
  gameOver,
  paused,
  showWaveTransition,
  targets,
  currentWave,
  highestWave,
  setHighestWave,
  setCurrentWave,
  setShowWaveTransition,
  setTargets,
  settings,
}) {
  const waveTimeoutRef = useRef(null);

  useEffect(() => {
    if (gameOver || paused || showWaveTransition) return;

    const activeTargets = targets.filter((t) => !t.isHit);

    // When all targets destroyed, start next wave (but not on initial render when targets is empty)
    if (activeTargets.length === 0 && currentWave >= 1) {
      if (process.env.NODE_ENV === 'development') {
        console.log(`Wave ${currentWave} complete! Starting wave ${currentWave + 1}`);
      }

      // Show wave transition
      setShowWaveTransition(true);

      // Update highest wave if needed
      const nextWave = currentWave + 1;
      if (nextWave > highestWave) {
        setHighestWave(nextWave);
        // Save to localStorage
        localStorage.setItem('highestWave', nextWave.toString());
      }

      // Clear any existing timeout
      if (waveTimeoutRef.current) {
        clearTimeout(waveTimeoutRef.current);
      }

      // Wait 5 seconds then spawn next wave (increased for stats visibility)
      // Import inside the effect to avoid lint issues with imports only used in callbacks
      import('@/lib/asteroid/_comp/Game/generateTargets').then(({ generateInitialTargets, getTargetCountForWave }) => {
        waveTimeoutRef.current = setTimeout(() => {
          setCurrentWave(nextWave);
          const targetCount = getTargetCountForWave(nextWave);
          setTargets(generateInitialTargets(targetCount, nextWave, settings.colorblindMode));
          setShowWaveTransition(false);
        }, 5000);
      });
    }
  }, [targets, gameOver, paused, showWaveTransition, currentWave, highestWave, setHighestWave, setCurrentWave, setShowWaveTransition, setTargets, settings]);
}
