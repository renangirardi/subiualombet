/**
 * Tells whether an update was applied while a server action's call was on its
 * way. The mark stays after the call, since its page arrives later.
 */
export function createCallLedger() {
  let updates = 0;
  let mark = 0;
  let calls = 0;
  return {
    updated: () => void (updates += 1),
    metUpdate: () => updates > mark,
    async during<Answer>(call: () => Promise<Answer>): Promise<Answer> {
      if (calls === 0) mark = updates;
      calls += 1;
      try {
        return await call();
      } finally {
        calls -= 1;
      }
    },
  };
}
