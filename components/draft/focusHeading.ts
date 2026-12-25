import styles from "./pick.module.css";
import { ORDER_TITLE_ID, START_TITLE_ID, TURN_LINE_ID } from "./titleIds";

/** A page without a draft has only its level 1 heading to move to. */
export function focusHeading(options?: FocusOptions) {
  const heading = document.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.classList.add(styles.heading);
  heading.focus(options);
}

/** The turn line, or the heading of a page that has none. */
export function focusTurnLine(options?: FocusOptions) {
  const turnLine = document.getElementById(TURN_LINE_ID);
  if (turnLine) turnLine.focus(options);
  else focusHeading(options);
}

/** On `/`: the order's heading, the start's, or else the greeting. */
export function focusHomeHeading(options?: FocusOptions) {
  const title =
    document.getElementById(ORDER_TITLE_ID) ??
    document.getElementById(START_TITLE_ID);
  if (title) title.focus(options);
  else focusHeading(options);
}
