import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { GameControls } from '@/_components/shared/GameControls';

const mockPush = jest.fn();
jest.mock('next/router', () => ({ useRouter: () => ({ push: mockPush }) }));

const setup = (props = {}) => {
  const onPause = jest.fn();
  const onRestart = jest.fn();
  const utils = render(<GameControls onPause={onPause} onRestart={onRestart} {...props} />);
  return { onPause, onRestart, ...utils };
};

describe('GameControls', () => {
  it.each(['Escape', 'p', 'P'])('toggles pause with %s', (key) => {
    const { onPause } = setup();
    fireEvent.keyDown(window, { key });
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('ignores a held key and unrelated keys', () => {
    const { onPause } = setup();
    fireEvent.keyDown(window, { key: 'Escape', repeat: true });
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    expect(onPause).not.toHaveBeenCalled();
  });

  it('leaves the keys to games that handle them', () => {
    const { onPause } = setup({ keyboardShortcut: false });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onPause).not.toHaveBeenCalled();
  });

  it('stops listening when removed', () => {
    const { onPause, unmount } = setup();
    unmount();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onPause).not.toHaveBeenCalled();
  });

  it('takes a forwarded pause key only from a frame on the page', () => {
    const { onPause } = setup();
    const frame = document.body.appendChild(document.createElement('iframe'));
    const send = (source) => act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { type: 'arcade:pause-key' }, source }));
    });
    send(window);
    expect(onPause).not.toHaveBeenCalled();
    send(frame.contentWindow);
    expect(onPause).toHaveBeenCalledTimes(1);
    frame.remove();
  });

  it('returns focus to where it was after a keyboard pause', () => {
    const Harness = () => {
      const [paused, setPaused] = React.useState(false);
      return (
        <>
          <button type="button">card</button>
          <GameControls onPause={() => setPaused((p) => !p)} onRestart={() => {}} paused={paused} />
        </>
      );
    };
    render(<Harness />);
    const card = screen.getByRole('button', { name: 'card' });
    card.focus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(card).toHaveFocus();
  });

  it('focuses Resume when paused and offers Restart and Home', () => {
    const { onRestart } = setup({ paused: true });
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(onRestart).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(mockPush).toHaveBeenCalledWith('/');
  });
});
