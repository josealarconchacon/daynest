import { breakpointFor } from './breakpoints';

describe('breakpointFor (§4.5)', () => {
  it.each([
    [360, 'mobile'],
    [639, 'mobile'],
    [640, 'tablet'],
    [1023, 'tablet'],
    [1024, 'desktop'],
    [1920, 'desktop'],
  ])('%i px → %s', (w, expected) => {
    expect(breakpointFor(w)).toBe(expected);
  });
});
