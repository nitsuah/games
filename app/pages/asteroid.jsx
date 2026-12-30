import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import styled from 'styled-components';
import { useSound } from '@/utils/audio/useSound';
import { AudioProvider, useAudio } from '@/contexts/AudioContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { ArcadeLayout } from '@/_components/home/ArcadeLayout';
import { HowToPlay } from '@/_components/shared/HowToPlay';
import { VirtualJoystick } from '@/_components/shared/gamepad/VirtualJoystick';
import { ShootButton } from '@/_components/shared/gamepad/ShootButton';
import { joystickToMovementKeys } from '@/lib/asteroid/_comp/Game/joystickKeys';

const Game = dynamic(() => import('@/lib/asteroid/_comp/Game/Game'), { ssr: false });
const Crosshair = dynamic(() => import('@/lib/asteroid/_comp/UI/Crosshair'), { ssr: false });

const Instructions = styled.div`
  position: absolute;
  /* Below the pause button at the top centre. */
  top: 52px;
  left: 0;
  width: 100%;
  text-align: center;
  color: white;
  z-index: 2;
  pointer-events: none;
  font-weight: bold;
  text-shadow: 0 0 8px #000;

  /* No pointer lock on touch screens. */
  @media (pointer: coarse) {
    display: none;
  }
`;

const GameContainer = styled.div`
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #000000;
  margin: 0;
  padding: 0;
`;

// Touch controls container - only visible on touch devices
const TouchControls = styled.div`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px 16px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  z-index: 1000;
  pointer-events: none;
  box-sizing: border-box;
  padding-bottom: env(safe-area-inset-bottom, 20px);

  @media (hover: hover) and (pointer: fine) {
    display: none;
  }
`;

const TouchControlsWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  pointer-events: all;

  /* The shared stick and FIRE button position themselves absolutely, which leaves
     these wrappers with no width and hangs the sticks off the screen edges. */
  & > * {
    position: static;
  }
`;

// Reload button for touch
const ReloadButton = styled.button`
  width: 70px;
  height: 70px;
  background: rgba(255, 165, 0, 0.6);
  border: 2px solid #ffa500;
  border-radius: 50%;
  color: white;
  font-weight: bold;
  font-size: 14px;
  cursor: pointer;
  z-index: 1000;
  touch-action: none;
  display: flex;
  align-items: center;
  justify-content: center;

  @media (hover: hover) and (pointer: fine) {
    display: none;
  }

  &:active {
    background: rgba(255, 165, 0, 0.8);
  }
`;

// Portrait rotate prompt
const RotatePrompt = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.95);
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  color: white;
  font-family: 'Courier New', monospace;
  padding: 20px;
  text-align: center;

  @media (orientation: portrait) {
    display: flex;
  }

  @media (hover: hover) and (pointer: fine) {
    display: none !important;
  }
`;

const TOUCH_INSTRUCTIONS = [
  'Left joystick: Move forward/back/strafe',
  'Right joystick: Aim camera',
  'FIRE button: Shoot',
  'RELOAD button: Reload weapon',
  'Landscape mode recommended',
];

const INSTRUCTIONS = [
  'Click to lock pointer as camera',
  'Mouse: Aim and look around',
  'Click: Shoot at asteroids',
  'WASD: Move / Space: Up / Shift: Down',
  'Q/E: Diagonal / Z/C: Roll / X: Yaw',
  'Esc: Release pointer / pause',
  'R or RELOAD button: Reload weapon',
  'Destroy all asteroids to advance waves',
  'Smaller asteroids are worth more points!',
  'O or the gear button: settings',
];

const AsteroidPage = () => {
  const [started, setStarted] = useState(false);

  return (
    <SettingsProvider>
      <AudioProvider>
        <ArcadeLayout fullscreenGame={true}>
          {!started && <HowToPlay title="ASTEROID" instructions={INSTRUCTIONS} touchInstructions={TOUCH_INSTRUCTIONS} onStart={() => setStarted(true)} />}
          {started && <AsteroidContent />}
        </ArcadeLayout>
      </AudioProvider>
    </SettingsProvider>
  );
};

const AsteroidContent = () => {
  const { soundEnabled } = useAudio();
  const { playSound } = useSound();
  const gameRef = useRef(null);

  useEffect(() => {
    import('@/utils/audio/SoundManager').then((module) => {
      module.default.setSoundEnabled(soundEnabled);
    });
  }, [soundEnabled]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    // Quit from the pause menu is already confirmed, so it skips the browser prompt.
    const release = () => window.removeEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('asteroid:quit', release);
    return () => {
      release();
      window.removeEventListener('asteroid:quit', release);
    };
  }, []);

  const handleHit = () => playSound('hit');
  const handleMiss = () => playSound('miss');

  // Touch control callbacks
  const handleMove = (x, y) => {
    if (gameRef.current) {
      gameRef.current.setMovementKeys(joystickToMovementKeys(x, y));
    }
  };

  const handleAim = (x, y) => {
    if (gameRef.current) {
      // Right joystick: rotate camera
      gameRef.current.setAimInput(x, y);
    }
  };

  const handleShoot = (held) => {
    if (gameRef.current) {
      gameRef.current.setShootInput(held);
    }
  };

  const handleReload = () => {
    if (gameRef.current) {
      gameRef.current.setReloadInput(true);
      setTimeout(() => {
        if (gameRef.current) gameRef.current.setReloadInput(false);
      }, 100);
    }
  };

  return (
    <GameContainer>
      <Instructions>
        Click to lock pointer as camera, Esc to exit
      </Instructions>
      <Crosshair />
      <Game
        controlsRef={gameRef}
        onHit={handleHit}
        onMiss={handleMiss}
      />
      <RotatePrompt>
        <div style={{ fontSize: 48, marginBottom: 16 }}>📱</div>
        <h2>Rotate your device</h2>
        <p style={{ marginTop: 8, opacity: 0.8, maxWidth: 300 }}>
          This game is designed for landscape mode.
          Please rotate your device to play.
        </p>
      </RotatePrompt>
      <TouchControls>
        <TouchControlsWrapper>
          <VirtualJoystick onMove={handleMove} />
        </TouchControlsWrapper>
        <TouchControlsWrapper>
          <ShootButton onHold={handleShoot} />
        </TouchControlsWrapper>
        <TouchControlsWrapper>
          <ReloadButton onClick={handleReload}>RELOAD</ReloadButton>
        </TouchControlsWrapper>
        <TouchControlsWrapper>
          <VirtualJoystick onMove={handleAim} />
        </TouchControlsWrapper>
      </TouchControls>
    </GameContainer>
  );
};

export default AsteroidPage;
