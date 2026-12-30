// Timeouts that stop counting while the game is halted.
export function createPausableTimers() {
  const pending = new Set();
  let paused = false;

  const arm = (timer) => {
    timer.startedAt = performance.now();
    timer.id = setTimeout(() => {
      pending.delete(timer);
      timer.fn();
    }, timer.remaining);
  };

  return {
    // Returns a cancel function.
    schedule(fn, ms) {
      const timer = { fn, remaining: ms, id: null, startedAt: 0 };
      pending.add(timer);
      if (!paused) arm(timer);
      return () => {
        clearTimeout(timer.id);
        pending.delete(timer);
      };
    },
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      pending.forEach((timer) => {
        if (!paused) return arm(timer);
        clearTimeout(timer.id);
        timer.remaining = Math.max(0, timer.remaining - (performance.now() - timer.startedAt));
      });
    },
    clear() {
      pending.forEach((timer) => clearTimeout(timer.id));
      pending.clear();
    },
  };
}
