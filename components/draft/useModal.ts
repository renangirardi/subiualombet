import { useEffect, useRef } from "react";

/**
 * Opens a native dialog as a modal while its component is mounted, with focus
 * on the button of the safe action.
 */
export function useModal() {
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    safe.current!.focus();
    return () => box.close();
  }, []);

  return { dialog, safe };
}
