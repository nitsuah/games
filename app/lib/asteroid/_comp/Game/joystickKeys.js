// Left joystick axes run from -1 to 1. Screen y grows downward, so a push up
// is a negative y. Small drifts inside the dead zone move nothing.
export const JOYSTICK_DEAD_ZONE = 0.3;

export function joystickToMovementKeys(x, y) {
  return {
    forward: y < -JOYSTICK_DEAD_ZONE,
    backward: y > JOYSTICK_DEAD_ZONE,
    left: x < -JOYSTICK_DEAD_ZONE,
    right: x > JOYSTICK_DEAD_ZONE,
  };
}
