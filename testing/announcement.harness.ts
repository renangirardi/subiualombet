// Reads the announcement of others' picks. Used by the tests of
// pick-announcement, around the harness of the live draft page.
import { vi } from "vitest";
import { boardOf, dialog, tick, update } from "@/testing/liveDraft.harness";
import type { Shown } from "@/lib/draft/liveBoard";

/** Duda's board: she is third, so her first turn is 3. */
export const duda = (options: Parameters<typeof boardOf>[0] = {}) =>
  boardOf({ own: 3, ...options });

/** An element's text without its `aria-hidden` parts: a picture's initials. */
export function textOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  for (const part of copy.querySelectorAll("[aria-hidden=true]")) part.remove();
  return copy.textContent ?? "";
}

/** The open dialog's texts, one by one, without what it reads out. */
export const shown = () =>
  Array.from(
    dialog()?.querySelectorAll("p:not([aria-live]), li") ?? [],
    textOf,
  );

/** How many dialogs the page has, open or not. */
export const dialogs = () => document.querySelectorAll("dialog").length;

/** The hidden element inside the announcement. */
export const live = () =>
  dialog()!.querySelector<HTMLElement>("p[aria-live=polite]")!;

/** Every sentence this element reads out from now on. */
export function listenTo(element: HTMLElement): () => string[] {
  const heard: string[] = [];
  const take = (records: MutationRecord[]) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.textContent) heard.push(node.textContent);
      }
    }
  };
  const observer = new MutationObserver(take);
  observer.observe(element, { childList: true, subtree: true });
  return () => {
    take(observer.takeRecords());
    return [...heard];
  };
}

/** Lets this much time pass with the route answering, so no notice comes. */
export async function passAnswering(ms: number, board: Shown): Promise<void> {
  for (let passed = 0; passed < ms; passed += 2000) await update(board);
  await tick(0);
}

/** Every call that could move the page under the reader. */
export function watchScrolling() {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const scroll = vi.fn();
  vi.stubGlobal("scrollTo", scroll);
  vi.stubGlobal("scrollBy", scroll);
  Element.prototype.scrollIntoView = scroll;
  return { focus, scroll };
}

export function stopWatchingScrolling(): void {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
}
