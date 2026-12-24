/**
 * The friends who are in: those on the list who have a record, in the list's
 * order. A record whose address is not listed does not count.
 */
export function friendsIn<T extends { email: string }>(
  listedEmails: readonly string[],
  records: readonly T[],
): T[] {
  return listedEmails.flatMap((email) =>
    records.filter((record) => record.email === email),
  );
}
