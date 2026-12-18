import { useEffect } from 'react';
import { handleHealthDepletion as handleHealthDepletionFn } from '@/lib/asteroid/_comp/Game/handleHealthDepletion';

/**
 * Player collision hook - handles player collision events and health depletion
 */
export function usePlayerCollision({
  gameOver,
  health,
  shieldActive,
  invincibilityActive,
  setHealth,
  setGameOver,
  pauseSound,
  playSound,
  showFlash,
  setShieldActive,
}) {
  useEffect(() => {
    const handleCollision = () => {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Game] playerCollision event received');
      }
      if (gameOver) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Game is over. Skipping collision handling.');
        }
        return;
      }

      if (health > 0) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Calling handleHealthDepletionFn...');
          console.log(`shieldActive: ${shieldActive}, invincibilityActive: ${invincibilityActive}`);
        }

        handleHealthDepletionFn({
          health,
          setHealth,
          setGameOver,
          pauseSound,
          playSound,
          showFlash,
          invincibilityActive,
          shieldActive,
          setShieldActive,
        });
      } else {
        if (process.env.NODE_ENV === 'development') {
          console.log('Health is already zero or game is over. Skipping handleHealthDepletionFn.');
        }
      }
    };

    window.addEventListener('playerCollision', handleCollision);

    return () => {
      window.removeEventListener('playerCollision', handleCollision);
    };
  }, [
    gameOver,
    shieldActive,
    invincibilityActive,
    health,
    setHealth,
    setGameOver,
    pauseSound,
    playSound,
    showFlash,
    setShieldActive,
  ]);
}