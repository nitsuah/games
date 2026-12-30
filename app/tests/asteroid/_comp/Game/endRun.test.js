import { endRun } from '@/lib/asteroid/_comp/Game/handleGameOver';

describe('endRun', () => {
  it('ends the run and keeps a new high score while targets are still flying', () => {
    const run = {
      setGameOver: jest.fn(),
      setHighScore: jest.fn(),
      setIsNewHighScore: jest.fn(),
      score: 300,
      highScore: 100,
    };
    endRun(run);
    expect(run.setGameOver).toHaveBeenCalledWith(true);
    expect(run.setHighScore).toHaveBeenCalledWith(300);
    expect(window.localStorage.getItem('asteroidHighScore')).toBe('300');
  });
});
