const portuguese = new Intl.Collator("pt-BR");

/** By code points, which `<` on strings is not: it compares UTF-16 units. */
function byCodePoints(a: string, b: string): number {
  const left = Array.from(a, (char) => char.codePointAt(0)!);
  const right = Array.from(b, (char) => char.codePointAt(0)!);
  const at = left.findIndex((point, index) => point !== right[index]);
  if (at === -1) return left.length - right.length;
  return at < right.length ? left[at] - right[at] : 1;
}

/** Alphabetical in Portuguese; names that tie follow their code points. */
export function sortNames(names: string[]): string[] {
  return [...names].sort(
    (a, b) => portuguese.compare(a, b) || byCodePoints(a, b),
  );
}
