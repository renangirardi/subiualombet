import { focusHomeHeading } from "./focusHeading";

/**
 * Where "Voltar" and Escape lead: to the button that opened the question, or to
 * the headings once that button has left the page. An update can remove it, and
 * the one then in its place is another draft's.
 */
export function createWayBack() {
  let opener: HTMLElement | null = null;
  let back = false;
  return {
    from(button: HTMLElement | null) {
      opener = button;
      back = false;
    },
    goBack: () => void (back = true),
    /** An answer says where focus goes instead. */
    forget: () => void (back = false),
    /** Moves focus if the question was left, and says whether it did. */
    take() {
      if (!back) return false;
      if (opener?.isConnected) opener.focus();
      else focusHomeHeading();
      return true;
    },
  };
}
