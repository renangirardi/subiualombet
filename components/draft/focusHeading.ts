import styles from "./pick.module.css";

/** A page without a draft has only its level 1 heading to move to. */
export function focusHeading() {
  const heading = document.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.classList.add(styles.heading);
  heading.focus();
}
