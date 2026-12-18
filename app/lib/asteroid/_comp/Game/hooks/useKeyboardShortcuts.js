import { useEffect } from 'react';

/**
 * Keyboard shortcuts hook - handles trail quality cycling, settings, etc.
 */
export function useKeyboardShortcuts({
  setTrailQuality,
  paused,
  gameOver,
  showSettings,
  setShowSettings,
}) {
  // Keyboard shortcut: press 't' to cycle trail quality Off -> Low -> High
  useEffect(() => {
    const cycle = (q) => (q === 'off' ? 'low' : q === 'low' ? 'high' : 'off');
    const onKey = (e) => {
      // ignore when typing in inputs
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      if (e.key && e.key.toLowerCase() === 't') {
        setTrailQuality((prev) => {
          const next = cycle(prev);
          try { localStorage.setItem('trailQuality', next) } catch { /* ignore */ }
          return next;
        });
      }
      // Open settings with 'O' key (when not paused/game over)
      if (e.key && e.key.toLowerCase() === 'o' && !paused && !gameOver) {
        setShowSettings(true);
      }
      // Close settings with 'Escape' key
      if (e.key === 'Escape' && showSettings) {
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setTrailQuality, paused, gameOver, showSettings, setShowSettings]);
}