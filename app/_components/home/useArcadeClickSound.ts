import { useRef, useCallback } from 'react';

export const useArcadeClickSound = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  return useCallback(() => {
    try {
      if (!audioRef.current) {
        const audio = new Audio('/sounds/shoot.mp3');
        audio.volume = 0.25;
        audioRef.current = audio;
      }
      const audio = audioRef.current;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Autoplay/interaction restrictions — ignore, it's purely cosmetic.
      });
    } catch {
      // Audio unsupported in this environment — ignore.
    }
  }, []);
};
