/** Count direction changes after filtering movements smaller than the given amplitude. */
export function countSwings(values: readonly number[], amplitude: number): number {
  if (values.length < 3) return 0;
  let swings = 0, direction = 0, extreme = values[0];
  for (const value of values) {
    if (direction === 0) {
      if (value - extreme >= amplitude) { direction = 1; extreme = value; }
      else if (extreme - value >= amplitude) { direction = -1; extreme = value; }
    } else if (direction === 1) {
      if (value > extreme) extreme = value;
      else if (extreme - value >= amplitude) { swings++; direction = -1; extreme = value; }
    } else {
      if (value < extreme) extreme = value;
      else if (value - extreme >= amplitude) { swings++; direction = 1; extreme = value; }
    }
  }
  return swings;
}
