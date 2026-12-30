import { useEffect, useState } from 'react';
import { createPausableTimers } from '@/utils/pausableTimers';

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
  // The wait for the next wave stops counting while the game is halted.
  const [timers] = useState(createPausableTimers);
  useEffect(() => { timers.setPaused(paused); }, [timers, paused]);
  // A restart ends the transition: the pending wave must not spawn into the new run.
  useEffect(() => {
    if (!showWaveTransition) timers.clear();
  }, [timers, showWaveTransition]);
  useEffect(() => () => timers.clear(), [timers]);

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

      timers.clear();

      // Wait 5 seconds then spawn next wave (increased for stats visibility)
      // Import inside the effect to avoid lint issues with imports only used in callbacks
      import('@/lib/asteroid/_comp/Game/generateTargets').then(({ generateInitialTargets, getTargetCountForWave }) => {
        timers.schedule(() => {
          setCurrentWave(nextWave);
          const targetCount = getTargetCountForWave(nextWave);
          setTargets(generateInitialTargets(targetCount, nextWave, settings.colorblindMode));
          setShowWaveTransition(false);
        }, 5000);
      });
    }
  }, [targets, gameOver, paused, showWaveTransition, currentWave, highestWave, setHighestWave, setCurrentWave, setShowWaveTransition, setTargets, settings, timers]);
}
