import { useRef, useState } from "react";

/** Opens the device's share sheet with the file alone, one at a time. */
export function useShareFile() {
  const sharing = useRef(false);
  const [failed, setFailed] = useState(false);

  // No wait before `navigator.share`: it must be called during the press.
  async function share(file: File) {
    if (sharing.current) return;
    sharing.current = true;
    setFailed(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the sheet without sending is not an error.
      if ((error as Error | undefined)?.name !== "AbortError") setFailed(true);
    } finally {
      sharing.current = false;
    }
  }

  return { share, failed };
}
