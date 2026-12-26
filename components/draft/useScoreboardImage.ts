import { useEffect, useState } from "react";
import type { ImageContent } from "@/components/art/imageContent";
import { makeScoreboardImage } from "@/components/art/makeScoreboardImage";

export type MadeImage =
  | { kind: "making" }
  | { kind: "failed" }
  | { kind: "ready"; file: File; url: string; shareable: boolean };

/** Whether this browser says it can share the file. */
function canShare(file: File): boolean {
  return (
    typeof navigator.share === "function" &&
    navigator.canShare?.({ files: [file] }) === true
  );
}

/**
 * Makes the image as soon as the dialog opens: a browser allows sharing only
 * right after a press, so the file must exist before it.
 */
export function useScoreboardImage(content: ImageContent, fileName: string) {
  const [image, setImage] = useState<MadeImage>({ kind: "making" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Closed, or run again: what arrives late is dropped.
    let stale = false;
    let url: string | undefined;
    makeScoreboardImage(content, fileName).then(
      (file) => {
        if (stale) return;
        url = URL.createObjectURL(file);
        setImage({ kind: "ready", file, url, shareable: canShare(file) });
      },
      () => {
        if (!stale) setImage({ kind: "failed" });
      },
    );
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [content, fileName, attempt]);

  function retry() {
    setImage({ kind: "making" });
    setAttempt((previous) => previous + 1);
  }

  return { image, retry };
}
