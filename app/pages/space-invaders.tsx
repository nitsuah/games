import React, { useState } from 'react';
import styled from 'styled-components';
import { ArcadeLayout } from '@/_components/home/ArcadeLayout';
import { SpaceInvadersGame } from '@/lib/space-invaders/SpaceInvadersGame';
import { HowToPlay } from '@/_components/shared/HowToPlay';
import { AudioController } from '@/_components/home/AudioController';

// Shrunk to leave a margin, except on portrait phones where the width is already tight.
const Stage = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  transform: scale(0.85);

  @media (max-width: 600px) and (orientation: portrait) {
    transform: none;
  }
`;

const TOUCH_INSTRUCTIONS = [
  'Joystick: move left and right',
  'FIRE button: shoot',
  'Hide behind shields for protection',
];

const INSTRUCTIONS = [
  'Arrow Keys: Move left/right',
  'Space: Shoot',
  'Defend your base from waves of invaders',
  'Hide behind shields for protection',
  'Score points for each enemy destroyed',
  'Survive as long as you can!',
];

const SpaceInvadersPage = () => {
  const [started, setStarted] = useState(false);

  return (
    <ArcadeLayout fullscreenGame={true} title="SPACE INVADERS">
      <AudioController inGame />
      {!started && <HowToPlay title="SPACE INVADERS" instructions={INSTRUCTIONS} touchInstructions={TOUCH_INSTRUCTIONS} onStart={() => setStarted(true)} />}
      {started && (
        <Stage>
          <SpaceInvadersGame />
        </Stage>
      )}
    </ArcadeLayout>
  );
};

export default SpaceInvadersPage;
