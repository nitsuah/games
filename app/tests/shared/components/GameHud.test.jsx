import React from 'react';
import { render, screen } from '@testing-library/react';
import { GameHud } from '@/_components/shared/GameHud';

describe('GameHud', () => {
  it('shows each stat as LABEL: value, in order, left side first', () => {
    render(<GameHud left={[['SCORE', 120], ['LEVEL', 2]]} right={[['LIVES', 3], ['HI', 900]]} />);
    expect(screen.getByTestId('game-hud')).toHaveTextContent(/SCORE: 120.*LEVEL: 2.*LIVES: 3.*HI: 900/);
  });
});
