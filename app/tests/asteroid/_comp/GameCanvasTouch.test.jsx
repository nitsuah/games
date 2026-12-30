import React from 'react';
import { render } from '@testing-library/react';
import GameCanvas from '@/lib/asteroid/_comp/Game/GameCanvas';
import Player from '@/lib/asteroid/_comp/Player/Player';

jest.mock('@react-three/fiber', () => ({
  Canvas: ({ children }) => <>{children}</>,
  useFrame: () => {},
  useThree: () => ({ camera: {}, scene: {} }),
}));
jest.mock('@react-three/drei', () => ({ PointerLockControls: () => null }));
jest.mock('@/lib/asteroid/_comp/Player/Player', () => jest.fn(() => null));
jest.mock('@/lib/asteroid/_comp/Weapons/ShootingSystem', () => () => null);
jest.mock('@/lib/asteroid/_comp/UI/BoundaryBox', () => () => null);
jest.mock('@/lib/asteroid/_comp/Target/TargetList', () => () => null);
jest.mock('@/lib/asteroid/_comp/Target/TargetCollisionHandler', () => () => null);
jest.mock('@/lib/asteroid/_comp/Target/CollisionDetection', () => () => null);

describe('GameCanvas touch input', () => {
  it('gives the player the stick refs, so input set after render still reaches it', () => {
    const movement = { current: { forward: false } };
    const aim = { current: { x: 0, y: 0 } };
    jest.spyOn(console, 'error').mockImplementation(() => {}); // three.js tags in jsdom
    render(<GameCanvas targets={[]} touchMovementKeysRef={movement} touchAimInputRef={aim} />);

    const props = Player.mock.calls.at(-1)[0];
    // The sticks replace the ref's value without re-rendering the canvas.
    movement.current = { forward: true };
    aim.current = { x: 1, y: 0 };

    expect(props.touchMovementKeys.current).toEqual({ forward: true });
    expect(props.touchAimInput.current).toEqual({ x: 1, y: 0 });
  });
});
