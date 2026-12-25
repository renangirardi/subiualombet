import { useEffect, useRef } from "react";

/**
 * Opens a native dialog as a modal while its component is mounted, with focus
 * on `safe`: the button of the safe action, or a field to fill.
 */
export function useModal<Safe extends HTMLElement = HTMLButtonElement>() {
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<Safe>(null);

  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    safe.current!.focus();
    return () => box.close();
  }, []);

  return { dialog, safe };
}
