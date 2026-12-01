/** Largest die size, in points. */
export const MAX_DIE_SIZE = 90;
/** Space between dice, as a fraction of the die size. */
const GAP_RATIO = 0.22;
const MAX_COLUMNS = 4;

export type DiceLayout = { size: number; gap: number; columns: number };

/**
 * The biggest dice that fit `count` dice into a `width` × `height` area, trying
 * 1–4 columns. On a tie, more columns wins (a wide row reads better than a tall column).
 */
export function fitDice(count: number, width: number, height: number): DiceLayout {
  let best: DiceLayout = { size: 0, gap: 0, columns: 1 };
  for (let columns = Math.min(count, MAX_COLUMNS); columns >= 1; columns--) {
    const rows = Math.ceil(count / columns);
    const size = Math.min(
      MAX_DIE_SIZE,
      width / (columns + (columns - 1) * GAP_RATIO),
      height / (rows + (rows - 1) * GAP_RATIO),
    );
    if (size > best.size) best = { size, gap: 0, columns };
  }
  const size = Math.max(0, Math.floor(best.size));
  return { size, gap: Math.round(size * GAP_RATIO), columns: best.columns };
}
