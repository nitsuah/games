const { breakoutProgressed } = require('../e2e/helpers');

jest.mock('@playwright/test', () => ({ expect: jest.fn() }));

describe('breakoutProgressed', () => {
  it('is false on a fresh board', () => {
    expect(breakoutProgressed('SCORE: 0\nLIVES: 3')).toBe(false);
  });

  it('is true after a brick scores', () => {
    expect(breakoutProgressed('SCORE: 10\nLIVES: 3')).toBe(true);
  });

  it('is true after a life is lost', () => {
    expect(breakoutProgressed('SCORE: 0\nLIVES: 2')).toBe(true);
    expect(breakoutProgressed('SCORE: 0\nLIVES: 0')).toBe(true);
  });
});
