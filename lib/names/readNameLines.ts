import { cleanPickName } from "@/lib/draft/pickName";

/** The most lines with something in them that one sending may hold. */
export const MAX_NAME_LINES = 1000;
/** In UTF-16 units, with each line ending counted as one. */
export const MAX_NAMES_TEXT = 100_000;

const LINE_END = /\r\n?/g;
// A line of nothing but these is blank: there is nothing to see in it.
const NOTHING =
  /^[\p{White_Space}\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]*$/u;

export type NameLines =
  | { problem: "empty" | "too_big" }
  | {
      problem: null;
      /** The names as they are saved, repeats included, in the text's order. */
      names: string[];
      /** The lines that break the rules of a name, as sent. */
      invalid: string[];
    };

/** The text of the field as one name per line: the page and the server agree. */
export function readNameLines(text: string): NameLines {
  // A form sends CRLF for each line break the field shows as LF.
  const unified = text.replace(LINE_END, "\n");
  if (unified.length > MAX_NAMES_TEXT) return { problem: "too_big" };
  const lines = unified.split("\n").filter((line) => !NOTHING.test(line));
  if (lines.length === 0) return { problem: "empty" };
  if (lines.length > MAX_NAME_LINES) return { problem: "too_big" };
  const names: string[] = [];
  const invalid: string[] = [];
  for (const line of lines) {
    const cleaned = cleanPickName(line);
    if (cleaned.problem === null) names.push(cleaned.name);
    else invalid.push(line);
  }
  return { problem: null, names, invalid };
}
