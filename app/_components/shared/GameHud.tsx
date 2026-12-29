import React from 'react';
import styled, { css } from 'styled-components';

export type HudStat = [label: string, value: number | string];

interface GameHudProps {
  /** Run stats, e.g. score and level. */
  left: HudStat[];
  /** Survival and record stats, e.g. lives and high score. */
  right: HudStat[];
  /** The board fills the screen instead of scaling to fit it. */
  fullScreen?: boolean;
}

const Hud = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  container-type: inline-size;
  pointer-events: none;
  z-index: 2;
`;

// On a scaled board the text shrinks with it, so it stays above the first row of
// bricks or invaders (50 of 600 board units down).
const Row = styled.div<{ $fullScreen: boolean }>`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  box-sizing: border-box;
  color: #fff;
  font-family: 'Courier New', monospace;
  line-height: 1.2;
  font-size: clamp(10px, 2.6cqw, 20px);
  padding: clamp(2px, 1cqw, 10px) clamp(6px, 2cqw, 20px) 0;

  ${({ $fullScreen }) => $fullScreen && css`
    font-size: clamp(14px, 2.6cqw, 20px);
    padding-top: max(10px, env(safe-area-inset-top, 0px));
  `}
`;

const Side = styled.div`
  display: flex;
  flex-wrap: wrap;
  column-gap: clamp(8px, 3cqw, 32px);
  white-space: nowrap;

  &:last-child {
    justify-content: flex-end;
  }

  /* Leave the top centre to the pause button where the board is wide enough. */
  @container (min-width: 420px) {
    max-width: calc(50% - 36px);
  }
`;

const stats = (list: HudStat[]) => list.map(([label, value]) => <div key={label}>{`${label}: ${value}`}</div>);

export const GameHud = ({ left, right, fullScreen = false }: GameHudProps) => (
  <Hud data-testid="game-hud">
    <Row $fullScreen={fullScreen}>
      <Side>{stats(left)}</Side>
      <Side>{stats(right)}</Side>
    </Row>
  </Hud>
);
