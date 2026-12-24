"use client";

import { useState } from "react";
import styles from "./authViews.module.css";

/**
 * The friend's own photo, asked of its host directly and with no referrer.
 * Decorative: the greeting beside it names the friend. Removed when it fails to
 * load.
 */
export function FriendPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  // A failure before hydration fires no event React can hear.
  const checkLoaded = (image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image would fetch and resize the photo on our server
    <img
      ref={checkLoaded}
      className={styles.photo}
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      // Keeps React from preloading it apart from this element.
      fetchPriority="low"
      onError={() => setFailed(true)}
    />
  );
}
