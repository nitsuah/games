import { useEffect } from 'react';
import { useSound } from '@/utils/audio/useSound';
import { useAudio } from '@/contexts/AudioContext';

/**
 * Game audio hook - handles background music, dynamic music system, and volume settings
 */
export function useGameAudio({
  musicEnabled,
  gameOver,
  paused,
  showWaveTransition,
  currentWave,
  settings,
  playSound,
  pauseSound,
  isAudioReady,
}) {
  // Dynamic music system - procedural layered audio
  useEffect(() => {
    if (gameOver || !musicEnabled || paused || showWaveTransition) return;

    import('@/utils/audio/DynamicMusicSystem').then((module) => {
      const musicSystem = module.getDynamicMusicSystem();

      if (!musicSystem.isPlaying) {
        musicSystem.start(currentWave);
      }
    });

    // Cleanup on unmount or game over
    return () => {
      import('@/utils/audio/DynamicMusicSystem').then((module) => {
        if (gameOver) {
          module.getDynamicMusicSystem().stop();
        }
      });
    };
  }, [musicEnabled, gameOver, paused, showWaveTransition, currentWave]);

  // Update music intensity when wave changes
  useEffect(() => {
    if (!gameOver && musicEnabled && !paused) {
      import('@/utils/audio/DynamicMusicSystem').then((module) => {
        module.getDynamicMusicSystem().updateWave(currentWave);
      });
    }
  }, [currentWave, gameOver, musicEnabled, paused]);

  // Apply volume settings from SettingsContext
  useEffect(() => {
    // Apply music volume to DynamicMusicSystem
    import('@/utils/audio/DynamicMusicSystem').then((module) => {
      const musicSystem = module.getDynamicMusicSystem();
      const musicVolume = settings.masterVolume * settings.musicVolume;
      musicSystem.setVolume(musicVolume);
    });

    // Apply SFX volume to SoundManager
    import('@/utils/audio/SoundManager').then((module) => {
      const soundManager = module.default;
      const sfxVolume = settings.masterVolume * settings.sfxVolume;
      soundManager.setSfxVolume(sfxVolume);
    });
  }, [settings.masterVolume, settings.musicVolume, settings.sfxVolume]);

  // Play background music on mount and control based on musicEnabled
  useEffect(() => {
    if (!isAudioReady) {
      return;
    }

    if (!gameOver && musicEnabled) {
      playSound('bgm').catch((err) => console.error('Failed to play bgm:', err));
    } else if (!musicEnabled) {
      pauseSound('bgm');
    }

    return () => {
      if (gameOver) {
        pauseSound('bgm'); // Pause background music when the game ends
      }
    };
  }, [playSound, pauseSound, gameOver, musicEnabled, isAudioReady]);
}