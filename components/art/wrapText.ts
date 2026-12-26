import { graphemes } from "@/lib/friends/shortName";

type Measure = (text: string) => number;

/** A word wider than a line, in pieces that fit it. */
function broken(word: string, width: number, measure: Measure): string[] {
  const pieces = [""];
  for (const character of graphemes(word)) {
    const last = pieces.length - 1;
    const longer = pieces[last] + character;
    if (pieces[last] === "" || measure(longer) <= width) pieces[last] = longer;
    else pieces.push(character);
  }
  return pieces;
}

/** A text in lines no wider than `width`, breaking a long word if needed. */
export function wrapText(
  text: string,
  width: number,
  measure: Measure,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    const pieces = broken(word, width, measure);
    line = pieces.pop()!;
    lines.push(...pieces);
  }
  if (line) lines.push(line);
  return lines;
}
