import { useRef, useImperativeHandle } from 'react';

/**
 * Touch input hook for mobile controls
 * Provides refs and imperative handle for touch input state
 */
export function useTouchInput(ref) {
  const touchMovementKeysRef = useRef({ forward: false, backward: false, left: false, right: false });
  const touchAimInputRef = useRef({ x: 0, y: 0 });
  const touchShootRef = useRef(false);
  const touchReloadRef = useRef(false);

  useImperativeHandle(ref, () => ({
    setMovementKeys: (keys) => {
      touchMovementKeysRef.current = keys;
    },
    setAimInput: (x, y) => {
      touchAimInputRef.current = { x, y };
    },
    setShootInput: (held) => {
      touchShootRef.current = held;
    },
    setReloadInput: (held) => {
      touchReloadRef.current = held;
    },
  }));

  return {
    touchMovementKeysRef,
    touchAimInputRef,
    touchShootRef,
    touchReloadRef,
  };
}