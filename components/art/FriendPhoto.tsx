"use client";

import { type ReactNode, useState } from "react";
import styles from "./FriendAvatar.module.css";

type Props = { src: string; fallback?: ReactNode; size?: "small" };

/**
 * The friend's own photo, asked of its host directly and with no referrer.
 * Decorative: the name beside it says who it is. When it fails to load, the
 * fallback takes its place.
 */
export function FriendPhoto({ src, fallback = null, size }: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;

  // A failure before hydration fires no event React can hear.
  const checkLoaded = (image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image would fetch and resize the photo on our server
    <img
      ref={checkLoaded}
      className={size ? `${styles.photo} ${styles[size]}` : styles.photo}
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      // Keeps React from preloading it apart from this element.
      fetchPriority="low"
      onError={() => setFailed(true)}
    />
  );
}
