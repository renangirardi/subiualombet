/** The longest name the scoreboard image writes, in characters as read. */
const LONGEST = 40;

// For browsers without `Intl.Segmenter`, which the build supports (Firefox 111
// to 124): a flag, or a code point with what is joined to it (accents, skin
// tones, variation selectors, tags and zero-width joiners).
const CLUSTER =
  /\p{RI}\p{RI}|.(?:\p{M}|\p{Emoji_Modifier}|[\u{e0020}-\u{e007f}]|\u200d.)*/gsu;

/** A text in characters as read: an emoji or an accented letter is one. */
export function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== "function") return text.match(CLUSTER) ?? [];
  const segments = new Intl.Segmenter("pt-BR").segment(text);
  return Array.from(segments, ({ segment }) => segment);
}

/** A name of more than 40 characters, cut to 39 and "…". */
export function shortName(name: string): string {
  const characters = graphemes(name);
  if (characters.length <= LONGEST) return name;
  return `${characters.slice(0, LONGEST - 1).join("")}…`;
}
