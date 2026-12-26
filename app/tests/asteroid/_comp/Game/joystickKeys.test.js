import { joystickToMovementKeys } from '@/lib/asteroid/_comp/Game/joystickKeys';

const none = { forward: false, backward: false, left: false, right: false };

describe('joystickToMovementKeys', () => {
  it('moves nothing at rest, inside the dead zone or on its edge', () => {
    expect(joystickToMovementKeys(0, 0)).toEqual(none);
    expect(joystickToMovementKeys(0.3, -0.3)).toEqual(none);
  });

  it('maps a push up to forward and a pull down to backward', () => {
    expect(joystickToMovementKeys(0, -1)).toEqual({ ...none, forward: true });
    expect(joystickToMovementKeys(0, 1)).toEqual({ ...none, backward: true });
  });

  it('maps sideways pushes to strafing and combines diagonals', () => {
    expect(joystickToMovementKeys(-1, 0)).toEqual({ ...none, left: true });
    expect(joystickToMovementKeys(0.5, -0.5)).toEqual({ ...none, forward: true, right: true });
  });
});
