import { createPausableTimers } from '@/utils/pausableTimers';

describe('createPausableTimers', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('does not count time spent paused', () => {
    const timers = createPausableTimers();
    const fn = jest.fn();
    timers.schedule(fn, 1000);
    jest.advanceTimersByTime(400);
    timers.setPaused(true);
    jest.advanceTimersByTime(5000);
    expect(fn).not.toHaveBeenCalled();
    timers.setPaused(false);
    jest.advanceTimersByTime(599);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('holds a timer scheduled during a pause, and drops cancelled or cleared ones', () => {
    const timers = createPausableTimers();
    const held = jest.fn();
    const cancelled = jest.fn();
    const cleared = jest.fn();
    timers.setPaused(true);
    timers.schedule(held, 100);
    timers.schedule(cancelled, 100)();
    jest.advanceTimersByTime(500);
    expect(held).not.toHaveBeenCalled();
    timers.setPaused(false);
    jest.advanceTimersByTime(100);
    timers.schedule(cleared, 100);
    timers.clear();
    jest.advanceTimersByTime(500);
    expect(held).toHaveBeenCalledTimes(1);
    expect(cancelled).not.toHaveBeenCalled();
    expect(cleared).not.toHaveBeenCalled();
  });
});
