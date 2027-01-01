// The checks the server actions share. They live apart from them: a "use server"
// file may export only async functions.
import { z } from "zod";
import { parseSeasonYear } from "@/lib/draft/parseSeasonYear";
import { TURN_LIMIT } from "@/lib/draft/turnPosition";

// Exactly one value each: of four digits, a moment with milliseconds in UTC, or
// of one or two digits.
export const yearValues = z.tuple([z.string().regex(/^\d{4}$/)]);
export const startedAtValues = z.tuple([z.iso.datetime({ precision: 3 })]);
const numberValues = z.tuple([z.string().regex(/^\d{1,2}$/)]);

/** The fields that name a turn of a year's draft. */
export const turnShape = {
  year: yearValues,
  startedAt: startedAtValues,
  number: numberValues,
};

/** What a form sent for those fields, to be parsed. */
export function turnEntries(formData: FormData) {
  return {
    year: formData.getAll("year"),
    startedAt: formData.getAll("startedAt"),
    number: formData.getAll("number"),
  };
}

type TurnValues = z.infer<z.ZodObject<typeof turnShape>>;

/**
 * The turn these values ask about, or null for a year or turn there is not.
 * `last` is the last turn the request may name.
 */
export function toTurn(values: TurnValues, last = TURN_LIMIT) {
  const year = parseSeasonYear(values.year[0]);
  const number = Number(values.number[0]);
  if (year === null || number < 1 || number > last) return null;
  return { year, startedAt: values.startedAt[0], number };
}
