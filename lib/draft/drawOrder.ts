/** A whole number from 0 up to, and not including, `bound`. */
export type RandomInt = (bound: number) => number;

/**
 * A shuffled copy, by Fisher-Yates: every order is equally likely when
 * `randomInt` is uniform. The app passes a cryptographic source.
 */
export function drawOrder<T>(items: readonly T[], randomInt: RandomInt): T[] {
  const order = [...items];
  for (let last = order.length - 1; last > 0; last -= 1) {
    const pick = randomInt(last + 1);
    [order[last], order[pick]] = [order[pick], order[last]];
  }
  return order;
}
