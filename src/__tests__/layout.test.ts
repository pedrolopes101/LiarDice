import { describe, expect, it } from '@jest/globals';

import { fitDice, MAX_DIE_SIZE } from '../layout';

/** Space the dice take up for a layout. */
function extent(count: number, layout: ReturnType<typeof fitDice>) {
  const rows = Math.ceil(count / layout.columns);
  return {
    width: layout.columns * layout.size + (layout.columns - 1) * layout.gap,
    height: rows * layout.size + (rows - 1) * layout.gap,
  };
}

describe('fitDice', () => {
  it('uses full-size dice in three columns when there is room', () => {
    expect(fitDice(5, 364, 500)).toEqual({ size: MAX_DIE_SIZE, gap: 20, columns: 3 });
  });

  it('keeps a few dice in one row', () => {
    expect(fitDice(2, 364, 500).columns).toBe(2);
    expect(fitDice(3, 364, 500).columns).toBe(3);
  });

  it('shrinks the dice to fit a short area instead of overflowing', () => {
    // A phone browser with the address bar and banner: 8 dice, little height.
    const layout = fitDice(8, 364, 260);
    const used = extent(8, layout);
    expect(layout.size).toBeLessThan(MAX_DIE_SIZE);
    expect(used.width).toBeLessThanOrEqual(364);
    expect(used.height).toBeLessThanOrEqual(260);
  });

  it('always fits, for every dice count and a range of screen sizes', () => {
    for (let count = 1; count <= 12; count++) {
      for (const [w, h] of [[280, 180], [364, 260], [364, 600], [512, 400]]) {
        const used = extent(count, fitDice(count, w, h));
        expect(used.width).toBeLessThanOrEqual(w);
        expect(used.height).toBeLessThanOrEqual(h);
      }
    }
  });

  it('handles an area that has not been measured yet', () => {
    expect(fitDice(5, 0, 0).size).toBe(0);
  });
});
