// Stands in for `next/headers`: one browser's cookies, shared by what the
// server reads and what a server action writes.

export const jar = new Map<string, string>();

export async function headers(): Promise<Headers> {
  return new Headers({ cookie: cookieHeader() });
}

export async function cookies() {
  return {
    get(name: string) {
      const value = jar.get(name);
      if (value === undefined) return undefined;
      return { name, value: decodeURIComponent(value) };
    },
    set(name: string, value: string, options?: { maxAge?: number }) {
      if (options?.maxAge === 0) jar.delete(name);
      else jar.set(name, encodeURIComponent(value));
    },
  };
}

export function cookieHeader(): string {
  return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}
