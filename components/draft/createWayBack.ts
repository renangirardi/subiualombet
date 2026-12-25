import { focusHomeHeading } from "./focusHeading";

/**
 * Where "Voltar" and Escape lead: to the button that opened the question, or to
 * the headings if an update removed that button or changed what it says. The
 * start button outlives its year, so being on the page is not enough.
 */
export function createWayBack() {
  let opener: HTMLElement | null = null;
  let asked: string | null = null;
  let back = false;
  return {
    from(button: HTMLElement | null) {
      opener = button;
      asked = button?.textContent ?? null;
      back = false;
    },
    goBack: () => void (back = true),
    /** An answer says where focus goes instead. */
    forget: () => void (back = false),
    /** Moves focus if the question was left, and says whether it did. */
    take() {
      if (!back) return false;
      if (opener?.isConnected && opener.textContent === asked) opener.focus();
      else focusHomeHeading();
      return true;
    },
  };
}
