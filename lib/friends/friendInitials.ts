/** A letter or digit, with any accent stored as a separate character. */
const INITIAL = /[\p{L}\p{Nd}]\p{M}*/u;

/**
 * The initials of a name, in upper case: of its first and last words that have a
 * letter or a digit. Empty when no word has one.
 */
export function friendInitials(name: string): string {
  const firsts = name.split(/\s+/).flatMap((word) => {
    const found = INITIAL.exec(word);
    return found ? [found[0]] : [];
  });
  const ends = firsts.length > 1 ? [firsts[0], firsts.at(-1)] : firsts;
  return ends.join("").toUpperCase();
}
