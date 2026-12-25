// jsdom has no `showModal` nor `close`. This stands in for them as a browser
// behaves: `open` follows at once, and the `close` event arrives later.
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

export const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
});

function close(this: HTMLDialogElement) {
  if (!this.hasAttribute("open")) return;
  this.removeAttribute("open");
  setTimeout(() => this.dispatchEvent(new Event("close")));
}

// For the whole file: the unmount that closes a dialog runs after `afterEach`.
export function useFakeDialog(): void {
  const dialog = () => HTMLDialogElement.prototype;
  beforeAll(() => {
    Object.assign(dialog(), { showModal, close });
  });
  // A block body: a function returned from the hook would be run as a cleanup.
  beforeEach(() => {
    showModal.mockClear();
  });
  afterAll(() => {
    Reflect.deleteProperty(dialog(), "showModal");
    Reflect.deleteProperty(dialog(), "close");
  });
}
