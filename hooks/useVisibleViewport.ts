import { useEffect, type RefObject } from "react";

/**
 * Tells an element the part of the window that can be seen, in CSS variables:
 * a phone's keyboard covers the rest without changing the window.
 */
export function useVisibleViewport(element: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    const box = element.current;
    if (!view || !box) return;
    const tell = () => {
      box.style.setProperty("--view-height", `${view.height}px`);
      box.style.setProperty("--view-top", `${view.offsetTop}px`);
    };
    tell();
    view.addEventListener("resize", tell);
    view.addEventListener("scroll", tell);
    return () => {
      view.removeEventListener("resize", tell);
      view.removeEventListener("scroll", tell);
    };
  }, [element]);
}
