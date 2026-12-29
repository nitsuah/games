import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import styled, { keyframes } from 'styled-components';
import { useRouter } from 'next/router';

const fadeIn = keyframes`
  from { opacity: 0; transform: scaleY(0.8); }
  to   { opacity: 1; transform: scaleY(1); }
`;

const Bar = styled.div`
  position: fixed;
  top: env(safe-area-inset-top, 0px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none; /* let clicks pass through the gap */
`;

const PauseBtn = styled.button`
  pointer-events: all;
  margin-top: 0;
  background: rgba(0, 0, 0, 0.82);
  border: 2px solid #00ffff;
  border-top: none;
  border-radius: 0 0 12px 12px;
  color: #00ffff;
  padding: 4px 18px 6px;
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  transition: background 0.15s;

  &:hover {
    background: rgba(0, 255, 255, 0.18);
  }

  &:focus-visible {
    outline: 3px solid #fff;
    outline-offset: -5px;
  }
`;

const Menu = styled.div`
  pointer-events: all;
  display: flex;
  gap: 8px;
  background: rgba(0, 0, 0, 0.9);
  border: 2px solid #00ffff;
  border-top: none;
  border-radius: 0 0 14px 14px;
  padding: 10px 16px 12px;
  animation: ${fadeIn} 0.15s ease forwards;
  transform-origin: top center;
`;

const MenuBtn = styled.button`
  background: rgba(0, 255, 255, 0.08);
  border: 1.5px solid #00ffff;
  color: #00ffff;
  padding: 6px 14px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-family: 'Courier New', monospace;
  letter-spacing: 0.5px;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: background 0.15s;
  white-space: nowrap;

  /* Icons only on narrow phones; aria-label keeps the name. */
  @media (max-width: 420px) {
    min-width: 48px;
    min-height: 44px;
    justify-content: center;
    font-size: 18px;

    span { display: none; }
  }

  &:hover {
    background: rgba(0, 255, 255, 0.25);
  }

  &:focus-visible {
    outline: 3px solid #fff;
    outline-offset: 2px;
  }
`;

interface GameControlsProps {
  onPause: () => void;
  onRestart: () => void;
  paused?: boolean;
  /** Turn off where the game already handles Escape itself. */
  keyboardShortcut?: boolean;
}

const noSubscribe = () => () => {};

export const GameControls = ({ onPause, onRestart, paused = false, keyboardShortcut = true }: GameControlsProps) => {
  const router = useRouter();
  // Rendered on <body>: inside the cabinet, its transform and artwork cover a "fixed" bar.
  // null on the server; document.body from the first client render, so the bar never skips a frame.
  const body = useSyncExternalStore<HTMLElement | null>(noSubscribe, () => document.body, () => null);
  const onPauseRef = useRef(onPause);
  useEffect(() => { onPauseRef.current = onPause; }, [onPause]);

  // Where focus was when a key paused the game (noted before the page makes a frame inert).
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  useEffect(() => {
    if (!keyboardShortcut) return undefined;
    const toggle = () => {
      if (!pausedRef.current) returnFocusRef.current = document.activeElement as HTMLElement | null;
      onPauseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Escape' && e.key.toLowerCase() !== 'p')) return;
      toggle();
    };
    // Framed games (Dodge Blocks, Memory Match) forward the same keys as a message.
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'arcade:pause-key') return;
      const fromOurFrame = Array.from(document.querySelectorAll('iframe'))
        .some((frame) => frame.contentWindow === e.source);
      if (fromOurFrame) toggle();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [keyboardShortcut]);

  // Keyboard players land on Resume when the menu opens, and get their place back after.
  const resumeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (paused) {
      resumeRef.current?.focus();
      return;
    }
    const previous = returnFocusRef.current;
    returnFocusRef.current = null;
    if (previous?.isConnected && previous !== document.body) previous.focus();
  }, [paused, body]);

  if (!body) return null;

  return createPortal(
    <Bar>
      {!paused && (
        <PauseBtn onClick={onPause} aria-label="Pause Game" title="Pause (Esc or P)">
          ⏸
        </PauseBtn>
      )}
      {paused && (
        <Menu>
          <MenuBtn ref={resumeRef} onClick={onPause} aria-label="Resume" title="Resume">▶ <span>Resume</span></MenuBtn>
          <MenuBtn onClick={onRestart} aria-label="Restart" title="Restart">🔄 <span>Restart</span></MenuBtn>
          <MenuBtn onClick={() => router.push('/')} aria-label="Home" title="Back to arcade">🏠 <span>Home</span></MenuBtn>
        </Menu>
      )}
    </Bar>,
    body
  );
};
